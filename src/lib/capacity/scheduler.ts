import type {
  CalendarExceptionLike,
  CapacityWarning,
  FactoryCalendarLike,
  ForwardScheduleInput,
  ForwardScheduleResult,
  ShiftAssignmentLike,
  ShiftScheduleLike,
  ShiftTemplateLike,
} from "./types";
import {
  addDays,
  buildMachineCapacitySlots,
  shiftEndDateTime,
  startOfDay,
} from "./calendar";
import { employeeOverloadWarnings } from "./conflicts";

const DEFAULT_MAX_HORIZON_DAYS = 365;

export function forwardSchedule(params: {
  input: ForwardScheduleInput;
  calendar: FactoryCalendarLike;
  templates: ShiftTemplateLike[];
  schedules: ShiftScheduleLike[];
  exceptions: CalendarExceptionLike[];
  assignments: ShiftAssignmentLike[];
}): ForwardScheduleResult {
  const { input, calendar, templates, schedules, exceptions, assignments } = params;
  const warnings: CapacityWarning[] = [];

  if (!input.machineId) {
    return {
      plannedStart: input.startDate ?? new Date(),
      plannedEnd: input.startDate ?? new Date(),
      totalMinutes: input.estimatedMinutes,
      slices: [],
      warnings: [{ code: "NO_MACHINE", message: "Termin hesabı için makine seçilmelidir." }],
    };
  }

  if (input.estimatedMinutes <= 0) {
    const now = input.startDate ?? new Date();
    return {
      plannedStart: now,
      plannedEnd: now,
      totalMinutes: 0,
      slices: [],
      warnings: [],
    };
  }

  const start = startOfDay(input.startDate ?? new Date());
  const maxDays = input.maxHorizonDays ?? DEFAULT_MAX_HORIZON_DAYS;
  const endHorizon = addDays(start, maxDays);

  const slots = buildMachineCapacitySlots({
    fromDate: start,
    toDate: endHorizon,
    machineId: input.machineId,
    calendar,
    templates,
    schedules,
    exceptions,
    assignments,
    excludeAssignmentIds: input.excludeAssignmentIds,
  });

  if (input.shiftTemplateId) {
    const filtered = slots.filter((s) => s.shiftTemplateId === input.shiftTemplateId);
    slots.length = 0;
    slots.push(...filtered);
  }

  let remaining = input.estimatedMinutes;
  const slices: ForwardScheduleResult["slices"] = [];
  let plannedStart: Date | null = null;
  let plannedEnd: Date | null = null;

  for (const slot of slots) {
    if (remaining <= 0) break;
    if (slot.netMinutesAvailable <= 0) continue;

    const take = Math.min(remaining, slot.netMinutesAvailable);
    if (take <= 0) continue;

    if (!plannedStart) plannedStart = new Date(slot.date);

    const template = templates.find((t) => t.id === slot.shiftTemplateId);
    if (template) {
      plannedEnd = shiftEndDateTime(slot.date, template);
    } else {
      plannedEnd = new Date(slot.date);
    }

    slices.push({
      date: new Date(slot.date),
      shiftTemplateId: slot.shiftTemplateId,
      shiftCode: slot.shiftCode,
      minutes: take,
    });

    if (input.employeeId) {
      warnings.push(
        ...employeeOverloadWarnings(
          input.employeeId,
          slot.date,
          slot.shiftTemplateId,
          assignments,
        ),
      );
    }

    remaining -= take;
  }

  if (remaining > 0) {
    warnings.push({
      code: "NO_CAPACITY",
      message: `${maxDays} gün içinde yeterli makine kapasitesi bulunamadı (${remaining} dk planlanamadı).`,
    });
    if (!plannedEnd) plannedEnd = endHorizon;
  }

  const resultStart = plannedStart ?? start;
  const resultEnd = plannedEnd ?? start;

  return {
    plannedStart: resultStart,
    plannedEnd: resultEnd,
    totalMinutes: input.estimatedMinutes,
    slices,
    warnings,
  };
}
