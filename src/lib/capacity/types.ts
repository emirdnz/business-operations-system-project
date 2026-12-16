export type CapacityConstraintMode = "HYBRID";

export type ShiftTemplateLike = {
  id: string;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  grossMinutes: number;
  netMinutes: number;
  sortOrder: number;
  isActive: boolean;
};

export type ShiftScheduleLike = {
  dayOfWeek: number;
  shiftTemplateId: string;
  isWorkingDay: boolean;
};

export type CalendarExceptionLike = {
  date: Date;
  type: string;
  isWorking: boolean;
  note?: string | null;
};

export type FactoryCalendarLike = {
  timezone: string;
  saturdayWorking: boolean;
  sundayWorking: boolean;
};

export type ShiftAssignmentLike = {
  id: string;
  date: Date;
  shiftTemplateId: string;
  machineId: string | null;
  employeeId: string | null;
  plannedNetMinutes: number | null;
  status: string;
};

export type CapacitySlot = {
  date: Date;
  shiftTemplateId: string;
  shiftCode: string;
  shiftName: string;
  netMinutesTotal: number;
  netMinutesReserved: number;
  netMinutesAvailable: number;
};

export type ScheduledSlice = {
  date: Date;
  shiftTemplateId: string;
  shiftCode: string;
  minutes: number;
};

export type ForwardScheduleResult = {
  plannedStart: Date;
  plannedEnd: Date;
  totalMinutes: number;
  slices: ScheduledSlice[];
  warnings: CapacityWarning[];
};

export type CapacityWarning = {
  code: "EMPLOYEE_OVERLOAD" | "NO_MACHINE" | "NO_CAPACITY" | "MAX_HORIZON";
  message: string;
  employeeId?: string;
  date?: Date;
  shiftTemplateId?: string;
};

export type ForwardScheduleInput = {
  estimatedMinutes: number;
  machineId: string;
  startDate?: Date;
  shiftTemplateId?: string | null;
  employeeId?: string | null;
  excludeAssignmentIds?: string[];
  maxHorizonDays?: number;
};
