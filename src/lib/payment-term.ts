export type PaymentTermType = "STANDART" | "AY_SONU" | "PESIN" | "AY_HAFTA";

export const PAYMENT_TERM_TYPES = ["STANDART", "AY_SONU", "PESIN", "AY_HAFTA"] as const;

export type MonthWeekDay = {
  months?: number | null;
  week?: number | null;
  weekday?: number | null;
};

export const TERM_MONTH_OPTIONS = Array.from({ length: 13 }, (_, m) => ({
  value: m,
  label: m === 0 ? "Fatura ayı" : `${m} ay sonra`,
}));
export const TERM_WEEK_OPTIONS = [
  { value: 1, label: "1. hafta" },
  { value: 2, label: "2. hafta" },
  { value: 3, label: "3. hafta" },
  { value: 4, label: "4. hafta" },
  { value: 5, label: "Son hafta" },
];
export const TERM_WEEKDAY_OPTIONS = [
  { value: 1, label: "Pazartesi" },
  { value: 2, label: "Salı" },
  { value: 3, label: "Çarşamba" },
  { value: 4, label: "Perşembe" },
  { value: 5, label: "Cuma" },
  { value: 6, label: "Cumartesi" },
  { value: 7, label: "Pazar" },
];

const WEEKDAY_POSSESSIVE: Record<number, string> = {
  1: "Pazartesisi",
  2: "Salısı",
  3: "Çarşambası",
  4: "Perşembesi",
  5: "Cuması",
  6: "Cumartesisi",
  7: "Pazarı",
};

const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export function isValidMonthWeekDay(t: MonthWeekDay | null | undefined): boolean {
  return !!t && inRange(t.months, 0, 12) && inRange(t.week, 1, 5) && inRange(t.weekday, 1, 7);
}

export function formatMonthWeekDayShort(t: MonthWeekDay | null | undefined): string {
  if (!isValidMonthWeekDay(t)) return "Ay + Hafta + Gün";
  const day = TERM_WEEKDAY_OPTIONS.find((o) => o.value === t!.weekday)!.label;
  const week = t!.week === 5 ? "son" : `${t!.week}.`;
  return `${TERM_MONTH_OPTIONS[t!.months!].label} · ${week} ${day}`;
}

export function formatMonthWeekDayLong(t: MonthWeekDay | null | undefined): string {
  if (!isValidMonthWeekDay(t)) return "Ay + Hafta + Gün Vadesi";
  const month = t!.months === 0 ? "Fatura ayının" : `Fatura ayından ${t!.months} ay sonra, ayın`;
  const which = t!.week === 5 ? "son" : `${t!.week}.`;
  return `${month} ${which} ${WEEKDAY_POSSESSIVE[t!.weekday!]}`;
}

function nthWeekdayOfMonth(year: number, month: number, week: number, weekday: number): Date {
  const jsDay = weekday % 7;
  if (week >= 5) {
    const last = new Date(year, month + 1, 0);
    const back = (last.getDay() - jsDay + 7) % 7;
    return new Date(year, month, last.getDate() - back);
  }
  const first = new Date(year, month, 1);
  const fwd = (jsDay - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + fwd + (week - 1) * 7);
}

export type PaymentTermParty = "customer" | "supplier";

export function formatPaymentTermDayLabel(day: number | null | undefined): string {
  if (day == null || Number.isNaN(day) || day < 1 || day > 31) return "—";
  return `${day}. günü`;
}

export function formatPaymentTermBadgeText(
  type: PaymentTermType | string | null | undefined,
  days: number,
  dayOfMonth?: number | null,
  monthWeekDay?: MonthWeekDay | null,
): string {
  if (type === "AY_HAFTA") return formatMonthWeekDayShort(monthWeekDay);
  if (type === "AY_SONU") {
    const day =
      dayOfMonth != null && dayOfMonth >= 1 && dayOfMonth <= 31 ? dayOfMonth : null;
    return day != null ? `Ay Sonu Anlaşması · ${day}` : "Ay Sonu Anlaşması";
  }
  if (type === "PESIN") {
    return "Peşin Ödeme";
  }
  return `${days} gün`;
}

export function formatPaymentTermActivityLabel(
  type: PaymentTermType | string | null | undefined,
  days: number,
  dayOfMonth?: number | null,
  monthWeekDay?: MonthWeekDay | null,
): string {
  if (type === "AY_HAFTA") return `Ay + Hafta + Gün Vadesi (${formatMonthWeekDayLong(monthWeekDay)})`;
  if (type === "AY_SONU") {
    const day =
      dayOfMonth != null && dayOfMonth >= 1 && dayOfMonth <= 31 ? dayOfMonth : null;
    return day != null
      ? `Ay Sonu Anlaşması (Takip Eden Ayın ${day}'i)`
      : "Ay Sonu Anlaşması";
  }
  if (type === "PESIN") {
    return "Peşin Ödeme (0 Gün)";
  }
  return `Standart Vade (${days} Gün)`;
}

export type PaymentTermFields = {
  paymentTermType?: string | null;
  paymentTermDays: number;
  paymentTermDayOfMonth?: number | null;
  paymentTermMonths?: number | null;
  paymentTermWeek?: number | null;
  paymentTermWeekday?: number | null;
};

const monthWeekDayOf = (e: PaymentTermFields): MonthWeekDay => ({
  months: e.paymentTermMonths,
  week: e.paymentTermWeek,
  weekday: e.paymentTermWeekday,
});

export function formatPaymentTermFromEntity(entity: PaymentTermFields): string {
  return formatPaymentTermActivityLabel(
    entity.paymentTermType,
    entity.paymentTermDays,
    entity.paymentTermDayOfMonth,
    monthWeekDayOf(entity),
  );
}

export function paymentTermCalloutBody(
  party: PaymentTermParty,
  dayOfMonth?: number | null,
): { title: string; beforeDay: string; day: number | null; afterDay: string } {
  const hasDay =
    dayOfMonth != null && !Number.isNaN(dayOfMonth) && dayOfMonth >= 1 && dayOfMonth <= 31;

  const title = party === "customer" ? "Tahsilat Planı" : "Ödeme Planı";
  const beforeDay =
    "Bu cariye ait kesilecek faturaların vadesi, fatura kesim ayını takip eden ayın ";
  const afterDay = " olarak hesaplanacaktır.";

  return {
    title,
    beforeDay,
    day: hasDay ? dayOfMonth! : null,
    afterDay,
  };
}

export function computeDueDate(baseDate: Date, terms: PaymentTermFields): Date {
  const due = new Date(baseDate);
  if (terms.paymentTermType === "PESIN") return due;
  if (terms.paymentTermType === "AY_HAFTA") {
    const t = monthWeekDayOf(terms);
    if (isValidMonthWeekDay(t)) {
      const target = nthWeekdayOfMonth(due.getFullYear(), due.getMonth() + t.months!, t.week!, t.weekday!);
      if (target < new Date(due.getFullYear(), due.getMonth(), due.getDate())) {
        return nthWeekdayOfMonth(due.getFullYear(), due.getMonth() + t.months! + 1, t.week!, t.weekday!);
      }
      return target;
    }
  }
  if (terms.paymentTermType === "AY_SONU") {
    const day = isValidPaymentTermDay(terms.paymentTermDayOfMonth ?? null)
      ? (terms.paymentTermDayOfMonth as number)
      : 1;
    const next = new Date(due.getFullYear(), due.getMonth() + 1, 1);
    const lastDayOfNextMonth = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(day, lastDayOfNextMonth));
    return next;
  }
  due.setDate(due.getDate() + (terms.paymentTermDays ?? 30));
  return due;
}

export function sanitizePaymentTermDay(raw: string): number | undefined {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return undefined;
  const n = parseInt(digits, 10);
  if (Number.isNaN(n)) return undefined;
  return Math.min(31, Math.max(1, n));
}

export function isValidPaymentTermDay(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 31;
}
