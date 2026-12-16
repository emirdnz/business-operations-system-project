export type ExpenseTypeCode = "KARGO" | "SIGORTA" | "GUMRUK";

export type ExpenseFieldKey = "freightCostTry" | "insuranceCostTry" | "customsCostTry";

export type ExpenseAmounts = Record<ExpenseFieldKey, number>;

export const EXPENSE_FIELDS: {
  key: ExpenseFieldKey;
  type: ExpenseTypeCode;
  label: string;
}[] = [
  { key: "freightCostTry", type: "KARGO", label: "Kargo / Navlun" },
  { key: "insuranceCostTry", type: "SIGORTA", label: "Sigorta" },
  { key: "customsCostTry", type: "GUMRUK", label: "Gümrük / Beyanname" },
];

export const EMPTY_EXPENSES: ExpenseAmounts = {
  freightCostTry: 0,
  insuranceCostTry: 0,
  customsCostTry: 0,
};

export function expenseLabel(type: string | null | undefined): string | null {
  return EXPENSE_FIELDS.find((f) => f.type === type)?.label ?? null;
}

export function readExpenseAmounts(source: Partial<Record<ExpenseFieldKey, unknown>> | null | undefined): ExpenseAmounts {
  const out = { ...EMPTY_EXPENSES };
  for (const f of EXPENSE_FIELDS) {
    const n = Number(source?.[f.key]);
    out[f.key] = Number.isFinite(n) && n > 0 ? n : 0;
  }
  return out;
}

export function sumExpenses(e: ExpenseAmounts): number {
  return e.freightCostTry + e.insuranceCostTry + e.customsCostTry;
}

export function hasExpenses(e: ExpenseAmounts): boolean {
  return sumExpenses(e) > 0;
}

export function addExpenses(a: ExpenseAmounts, b: ExpenseAmounts): ExpenseAmounts {
  return {
    freightCostTry: a.freightCostTry + b.freightCostTry,
    insuranceCostTry: a.insuranceCostTry + b.insuranceCostTry,
    customsCostTry: a.customsCostTry + b.customsCostTry,
  };
}

export function remainingExpenses(estimate: ExpenseAmounts, recorded: ExpenseAmounts): ExpenseAmounts {
  return {
    freightCostTry: Math.max(0, estimate.freightCostTry - recorded.freightCostTry),
    insuranceCostTry: Math.max(0, estimate.insuranceCostTry - recorded.insuranceCostTry),
    customsCostTry: Math.max(0, estimate.customsCostTry - recorded.customsCostTry),
  };
}

export function expensesToInvoiceLines(
  e: ExpenseAmounts,
  fx: number,
): { description: string; quantity: number; unit: string; unitPrice: number; amount: number; expenseType: ExpenseTypeCode }[] {
  const rate = fx > 0 ? fx : 1;
  return EXPENSE_FIELDS.filter((f) => e[f.key] > 0).map((f) => {
    const converted = Math.round((e[f.key] / rate) * 100) / 100;
    return {
      description: f.label,
      quantity: 1,
      unit: "kalem",
      unitPrice: converted,
      amount: converted,
      expenseType: f.type,
    };
  });
}
