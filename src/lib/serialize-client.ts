import { Prisma } from "@prisma/client";
import { moneyNum } from "@/lib/money";

function isDecimal(value: unknown): value is Prisma.Decimal {
  return Prisma.Decimal.isDecimal(value);
}

export function serializeForClient<T>(value: T): T {
  if (value === null || value === undefined) return value;

  if (isDecimal(value)) {
    return moneyNum(value) as T;
  }

  if (value instanceof Date) {
    return value.toISOString() as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeForClient(item)) as T;
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = serializeForClient(val);
    }
    return out as T;
  }

  return value;
}
