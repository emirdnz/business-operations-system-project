import type { Prisma } from "@prisma/client";
import { moneyNum, type MoneyInput } from "@/lib/money";

export const IMMEDIATE_CASH_METHODS = ["NAKIT", "BANKA", "KART"] as const;
export const DEFERRED_CASH_METHODS = ["CEK", "SENET", "VADELI"] as const;

export const CIRO_METHODS = { CEK: "CIRO_CEK", SENET: "CIRO_SENET" } as const;

export const CASH_MOVEMENT_WHERE: Prisma.FinancialMovementWhereInput = {
  OR: [
    { method: { in: [...IMMEDIATE_CASH_METHODS] } },
    { method: { in: [...DEFERRED_CASH_METHODS] }, settled: true },
  ],
  NOT: { invoiceId: { not: null }, invoicePaymentId: null },
};

export type CashLikeMovement = {
  method: string;
  direction: string;
  amount: MoneyInput;
  settled: boolean;
  bankAccountId: string | null;
  currency?: string | null;
};

export type CurrencyBucket = { cash: number; bank: number; total: number };

export function foreignAmounts(
  foreign: Record<string, CurrencyBucket>,
  key: keyof CurrencyBucket = "total",
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(foreign)
      .map(([cur, b]) => [cur, b[key]] as const)
      .filter(([, v]) => Math.abs(v) >= 0.5),
  );
}

export function affectsCashOrBank(m: Pick<CashLikeMovement, "method" | "settled">): boolean {
  if ((IMMEDIATE_CASH_METHODS as readonly string[]).includes(m.method)) return true;
  if ((DEFERRED_CASH_METHODS as readonly string[]).includes(m.method)) return m.settled;
  return false;
}

export function signedAmount(m: Pick<CashLikeMovement, "direction" | "amount">): number {
  const amt = moneyNum(m.amount);
  return m.direction === "GELIR" ? amt : -amt;
}

export type CashBankSummary = {
  bankBalances: Map<string, number>;
  unassignedBankBalance: number;
  cashBalance: number;
  bankTotal: number;
  grandTotal: number;
  foreign: Record<string, CurrencyBucket>;
  movementCount: number;
};

export function computeCashBankSummary(movements: CashLikeMovement[]): CashBankSummary {
  const bankBalances = new Map<string, number>();
  let unassignedBankBalance = 0;
  let cashBalance = 0;
  let tryBank = 0;
  let movementCount = 0;
  const foreign: Record<string, CurrencyBucket> = {};

  for (const m of movements) {
    if (!affectsCashOrBank(m)) continue;
    const signed = signedAmount(m);
    movementCount += 1;
    const cur = (m.currency || "TRY").toUpperCase();
    const bucket = cur === "TRY" ? null : (foreign[cur] ??= { cash: 0, bank: 0, total: 0 });

    if (m.bankAccountId) {
      bankBalances.set(m.bankAccountId, (bankBalances.get(m.bankAccountId) ?? 0) + signed);
      if (bucket) bucket.bank += signed;
      else tryBank += signed;
    } else if (m.method === "NAKIT" || ((DEFERRED_CASH_METHODS as readonly string[]).includes(m.method) && m.settled)) {
      if (bucket) bucket.cash += signed;
      else cashBalance += signed;
    } else {
      if (bucket) bucket.bank += signed;
      else unassignedBankBalance += signed;
    }
    if (bucket) bucket.total += signed;
  }

  const bankTotal = tryBank + unassignedBankBalance;

  return {
    bankBalances,
    unassignedBankBalance,
    cashBalance,
    bankTotal,
    grandTotal: bankTotal + cashBalance,
    foreign,
    movementCount,
  };
}
