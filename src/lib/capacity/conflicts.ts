import type { CapacityWarning, ShiftAssignmentLike } from "./types";
import { sameCalendarDay } from "./calendar";

export function findMachineConflicts(
  machineId: string,
  date: Date,
  shiftTemplateId: string,
  assignments: ShiftAssignmentLike[],
  excludeAssignmentIds: string[] = [],
): ShiftAssignmentLike[] {
  const exclude = new Set(excludeAssignmentIds);
  return assignments.filter(
    (a) =>
      !exclude.has(a.id) &&
      a.machineId === machineId &&
      a.shiftTemplateId === shiftTemplateId &&
      sameCalendarDay(a.date, date) &&
      a.status !== "IPTAL" &&
      (a.plannedNetMinutes ?? 0) > 0,
  );
}

export function assertMachineAvailable(
  machineId: string,
  date: Date,
  shiftTemplateId: string,
  assignments: ShiftAssignmentLike[],
  excludeAssignmentIds: string[] = [],
): { ok: true } | { ok: false; error: string } {
  const conflicts = findMachineConflicts(
    machineId,
    date,
    shiftTemplateId,
    assignments,
    excludeAssignmentIds,
  );
  if (conflicts.length > 0) {
    return {
      ok: false,
      error:
        "Bu makine seçilen vardiyada başka bir iş emrine atanmış. Aynı tezgaha aynı vardiyada iki iş verilemez.",
    };
  }
  return { ok: true };
}

export function employeeOverloadWarnings(
  employeeId: string | null | undefined,
  date: Date,
  shiftTemplateId: string,
  assignments: ShiftAssignmentLike[],
): CapacityWarning[] {
  if (!employeeId) return [];

  const sameShift = assignments.filter(
    (a) =>
      a.employeeId === employeeId &&
      a.shiftTemplateId === shiftTemplateId &&
      sameCalendarDay(a.date, date) &&
      a.status !== "IPTAL",
  );

  const machineIds = new Set(
    sameShift.map((a) => a.machineId).filter((id): id is string => Boolean(id)),
  );

  if (machineIds.size >= 2) {
    return [
      {
        code: "EMPLOYEE_OVERLOAD",
        message: `Operatör aynı vardiyada ${machineIds.size} farklı makineye atanmış (kapasite aşımı uyarısı).`,
        employeeId,
        date,
        shiftTemplateId,
      },
    ];
  }

  return [];
}
