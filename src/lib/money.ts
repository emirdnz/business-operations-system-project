import { Prisma } from "@prisma/client";

export type MoneyInput = number | string | Prisma.Decimal | null | undefined;

export function moneyNum(v: MoneyInput): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v) || 0;
  return Number(v);
}

export function moneyDec(v: MoneyInput): Prisma.Decimal {
  const n = Math.round(moneyNum(v) * 100) / 100;
  return new Prisma.Decimal(n);
}

export function rateDec(v: MoneyInput): Prisma.Decimal {
  const n = Math.round(moneyNum(v) * 10000) / 10000;
  return new Prisma.Decimal(n);
}

export function fmtMoney(n: MoneyInput, currency = "TRY") {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(moneyNum(n));
}
