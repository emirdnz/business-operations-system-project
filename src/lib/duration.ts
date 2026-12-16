export const DURATION_UNITS = [
  { value: "DAKIKA", label: "Dk" },
  { value: "SAAT", label: "Saat" },
  { value: "GUN", label: "Gün" },
] as const;

export type DurationUnit = (typeof DURATION_UNITS)[number]["value"];

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

export function isDurationUnit(v: string): v is DurationUnit {
  return DURATION_UNITS.some((u) => u.value === v);
}

export function toMinutes(value: number, unit: DurationUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  switch (unit) {
    case "SAAT":
      return Math.round(value * MINUTES_PER_HOUR);
    case "GUN":
      return Math.round(value * MINUTES_PER_DAY);
    default:
      return Math.round(value);
  }
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (minutes == null || minutes <= 0) return "—";
  if (minutes % MINUTES_PER_DAY === 0) {
    const days = minutes / MINUTES_PER_DAY;
    return `${days} gün`;
  }
  if (minutes % MINUTES_PER_HOUR === 0) {
    const hours = minutes / MINUTES_PER_HOUR;
    return `${hours} saat`;
  }
  return `${minutes} dk`;
}

export function durationFromMinutes(
  minutes: number | null | undefined,
  preferredUnit?: DurationUnit,
): { value: number | null; unit: DurationUnit } {
  if (minutes == null || minutes <= 0) {
    return { value: null, unit: preferredUnit ?? "DAKIKA" };
  }

  if (preferredUnit) {
    switch (preferredUnit) {
      case "GUN":
        if (minutes % MINUTES_PER_DAY === 0) {
          return { value: minutes / MINUTES_PER_DAY, unit: "GUN" };
        }
        break;
      case "SAAT":
        if (minutes % MINUTES_PER_HOUR === 0) {
          return { value: minutes / MINUTES_PER_HOUR, unit: "SAAT" };
        }
        break;
      default:
        return { value: minutes, unit: "DAKIKA" };
    }
  }

  if (minutes % MINUTES_PER_DAY === 0) {
    return { value: minutes / MINUTES_PER_DAY, unit: "GUN" };
  }
  if (minutes % MINUTES_PER_HOUR === 0) {
    return { value: minutes / MINUTES_PER_HOUR, unit: "SAAT" };
  }
  return { value: minutes, unit: "DAKIKA" };
}

export function resolveMinutes(
  value: number | null | undefined,
  unit?: string | null,
): number | null {
  if (value == null || value === 0) return null;
  if (unit && isDurationUnit(unit)) return toMinutes(value, unit);
  return Math.round(value);
}
