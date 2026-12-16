import { prisma } from "@/lib/prisma";
import type {
  CalendarExceptionLike,
  FactoryCalendarLike,
  ShiftAssignmentLike,
  ShiftScheduleLike,
  ShiftTemplateLike,
} from "./types";

export type CapacityConfig = {
  calendar: FactoryCalendarLike;
  templates: ShiftTemplateLike[];
  schedules: ShiftScheduleLike[];
  exceptions: CalendarExceptionLike[];
};

export async function loadCapacityConfig(): Promise<CapacityConfig> {
  const [calendarRow, templates, schedules, exceptions] = await Promise.all([
    prisma.factoryCalendar.findUnique({ where: { id: "default" } }),
    prisma.shiftTemplate.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.shiftSchedule.findMany(),
    prisma.calendarException.findMany(),
  ]);

  return {
    calendar: calendarRow ?? {
      timezone: "Europe/Istanbul",
      saturdayWorking: false,
      sundayWorking: false,
    },
    templates,
    schedules,
    exceptions,
  };
}

export async function loadMachineAssignments(
  machineId: string,
  fromDate: Date,
  toDate: Date,
): Promise<ShiftAssignmentLike[]> {
  return prisma.shiftAssignment.findMany({
    where: {
      machineId,
      date: { gte: fromDate, lte: toDate },
      status: { not: "IPTAL" },
    },
  });
}

export async function scheduleRoutingStep(routingStepId: string, startDate?: Date) {
  const step = await prisma.routingStep.findUnique({
    where: { id: routingStepId },
    include: { workOrder: true },
  });
  if (!step?.machineId || !step.estimatedMinutes) {
    return { ok: false as const, error: "Makine ve tahmini süre gerekli." };
  }

  const config = await loadCapacityConfig();
  const from = startDate ?? step.workOrder.plannedStart ?? new Date();
  const to = new Date(from);
  to.setDate(to.getDate() + 400);

  const assignments = await loadMachineAssignments(step.machineId, from, to);

  const { forwardSchedule } = await import("./scheduler");
  const result = forwardSchedule({
    input: {
      estimatedMinutes: step.estimatedMinutes,
      machineId: step.machineId,
      startDate: from,
      shiftTemplateId: step.shiftTemplateId,
      employeeId: step.employeeId,
    },
    ...config,
    assignments,
  });

  await prisma.routingStep.update({
    where: { id: routingStepId },
    data: {
      plannedStart: result.plannedStart,
      plannedEnd: result.plannedEnd,
    },
  });

  return { ok: true as const, result };
}

export async function scheduleWorkOrderSteps(workOrderId: string) {
  const wo = await prisma.workOrder.findUnique({
    where: { id: workOrderId },
    include: { steps: { orderBy: { sequence: "asc" } } },
  });
  if (!wo) return { ok: false as const, error: "İş emri bulunamadı." };

  let cursor = wo.plannedStart ?? new Date();
  const warnings: import("./types").CapacityWarning[] = [];
  let firstStart: Date | null = null;
  let lastEnd: Date | null = null;

  for (const step of wo.steps) {
    if (!step.machineId || !step.estimatedMinutes || step.estimatedMinutes <= 0) continue;
    const res = await scheduleRoutingStep(step.id, cursor);
    if (!res.ok) continue;
    warnings.push(...res.result.warnings);
    if (!firstStart) firstStart = res.result.plannedStart;
    lastEnd = res.result.plannedEnd;
    cursor = res.result.plannedEnd;
  }

  if (firstStart || lastEnd) {
    await prisma.workOrder.update({
      where: { id: workOrderId },
      data: {
        ...(firstStart ? { plannedStart: firstStart } : {}),
        ...(lastEnd ? { plannedEnd: lastEnd } : {}),
      },
    });
  }

  return { ok: true as const, warnings, plannedStart: firstStart, plannedEnd: lastEnd };
}

export { forwardSchedule } from "./scheduler";
export { assertMachineAvailable, employeeOverloadWarnings, findMachineConflicts } from "./conflicts";
export * from "./types";
export * from "./calendar";
