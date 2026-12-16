import type {
  CalendarExceptionLike,
  CapacitySlot,
  FactoryCalendarLike,
  ShiftAssignmentLike,
  ShiftScheduleLike,
  ShiftTemplateLike,
} from "./types";

export function toIsoDayOfWeek(date: Date): number {
  const d = date.getDay();
  return d === 0 ? 7 : d;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function sameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function exceptionForDate(
  date: Date,
  exceptions: CalendarExceptionLike[],
): CalendarExceptionLike | undefined {
  return exceptions.find((e) => sameCalendarDay(e.date, date));
}

export function isWorkingDay(
  date: Date,
  calendar: FactoryCalendarLike,
  schedules: ShiftScheduleLike[],
  exceptions: CalendarExceptionLike[],
): boolean {
  const ex = exceptionForDate(date, exceptions);
  if (ex) return ex.isWorking;

  const dow = toIsoDayOfWeek(date);
  if (dow === 7 && !calendar.sundayWorking) return false;
  if (dow === 6 && !calendar.saturdayWorking) {
    const satSchedule = schedules.some((s) => s.dayOfWeek === 6 && s.isWorkingDay);
    if (!satSchedule) return false;
  }

  return schedules.some((s) => s.dayOfWeek === dow && s.isWorkingDay);
}

export function shiftsForDay(
  date: Date,
  templates: ShiftTemplateLike[],
  schedules: ShiftScheduleLike[],
): ShiftTemplateLike[] {
  const dow = toIsoDayOfWeek(date);
  const activeIds = new Set(
    schedules.filter((s) => s.dayOfWeek === dow && s.isWorkingDay).map((s) => s.shiftTemplateId),
  );
  return templates
    .filter((t) => t.isActive && activeIds.has(t.id))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code));
}

function reservedMinutesOnMachine(
  date: Date,
  shiftTemplateId: string,
  machineId: string,
  assignments: ShiftAssignmentLike[],
  excludeIds: Set<string>,
): number {
  return assignments
    .filter(
      (a) =>
        !excludeIds.has(a.id) &&
        a.machineId === machineId &&
        a.shiftTemplateId === shiftTemplateId &&
        sameCalendarDay(a.date, date) &&
        a.status !== "IPTAL",
    )
    .reduce((sum, a) => sum + (a.plannedNetMinutes ?? 0), 0);
}

export function buildMachineCapacitySlots(
  params: {
    fromDate: Date;
    toDate: Date;
    machineId: string;
    calendar: FactoryCalendarLike;
    templates: ShiftTemplateLike[];
    schedules: ShiftScheduleLike[];
    exceptions: CalendarExceptionLike[];
    assignments: ShiftAssignmentLike[];
    excludeAssignmentIds?: string[];
  },
): CapacitySlot[] {
  const {
    fromDate,
    toDate,
    machineId,
    calendar,
    templates,
    schedules,
    exceptions,
    assignments,
    excludeAssignmentIds = [],
  } = params;

  const exclude = new Set(excludeAssignmentIds);
  const slots: CapacitySlot[] = [];
  let cursor = startOfDay(fromDate);
  const end = startOfDay(toDate);

  while (cursor <= end) {
    if (isWorkingDay(cursor, calendar, schedules, exceptions)) {
      for (const shift of shiftsForDay(cursor, templates, schedules)) {
        const reserved = reservedMinutesOnMachine(
          cursor,
          shift.id,
          machineId,
          assignments,
          exclude,
        );
        const available = Math.max(0, shift.netMinutes - reserved);
        slots.push({
          date: new Date(cursor),
          shiftTemplateId: shift.id,
          shiftCode: shift.code,
          shiftName: shift.name,
          netMinutesTotal: shift.netMinutes,
          netMinutesReserved: reserved,
          netMinutesAvailable: available,
        });
      }
    }
    cursor = addDays(cursor, 1);
  }

  return slots;
}

export function shiftEndDateTime(date: Date, template: ShiftTemplateLike): Date {
  const [eh, em] = template.endTime.split(":").map(Number);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), eh, em, 0, 0);
  if (template.crossesMidnight || (eh < Number(template.startTime.split(":")[0]))) {
    end.setDate(end.getDate() + 1);
  }
  return end;
}
