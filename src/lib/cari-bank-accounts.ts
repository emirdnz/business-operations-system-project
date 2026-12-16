import { formatIbanTR } from "./auto-format";

export const BANK_CURRENCIES = [
  { code: "TRY", label: "TRY (TL)" },
  { code: "USD", label: "USD" },
  { code: "EUR", label: "EUR" },
  { code: "GBP", label: "GBP" },
  { code: "CHF", label: "CHF" },
] as const;
export const BANK_CURRENCY_CODES: string[] = BANK_CURRENCIES.map((c) => c.code);

export type CariBankAccountRow = {
  bankName: string;
  branchName: string;
  branchCode: string;
  currency: string;
  iban: string;
  swiftCode: string;
};

export const emptyBankAccount = (): CariBankAccountRow => ({
  bankName: "",
  branchName: "",
  branchCode: "",
  currency: "TRY",
  iban: "",
  swiftCode: "",
});

export const normalizeBankRow = (r: Partial<CariBankAccountRow>): CariBankAccountRow => {
  const base = emptyBankAccount();
  return {
    bankName: typeof r.bankName === "string" ? r.bankName : base.bankName,
    branchName: typeof r.branchName === "string" ? r.branchName : base.branchName,
    branchCode: typeof r.branchCode === "string" ? r.branchCode : base.branchCode,
    currency: typeof r.currency === "string" && r.currency ? r.currency : base.currency,
    iban: typeof r.iban === "string" ? r.iban : base.iban,
    swiftCode: typeof r.swiftCode === "string" ? r.swiftCode : base.swiftCode,
  };
};

export type CariBankAccountDb = {
  bankName: string | null;
  iban: string | null;
  branchName?: string | null;
  branchCode?: string | null;
  swiftCode?: string | null;
  currency?: string | null;
};

export function bankAccountsToRows(accounts: CariBankAccountDb[] | null | undefined): CariBankAccountRow[] {
  if (!accounts || accounts.length === 0) return [emptyBankAccount()];
  return accounts.map((a) => ({
    bankName: a.bankName ?? "",
    branchName: a.branchName ?? "",
    branchCode: a.branchCode ?? "",
    currency: a.currency || "TRY",
    iban: a.iban && /^TR\d{24}$/.test(a.iban) ? formatIbanTR(a.iban) : (a.iban ?? ""),
    swiftCode: a.swiftCode ?? "",
  }));
}

export const bankAccountRowIsEmpty = (a: CariBankAccountRow) =>
  !a.bankName.trim() && !a.iban.trim() && !a.branchName.trim() && !a.branchCode.trim() && !a.swiftCode.trim();

export const filledBankAccounts = (rows: CariBankAccountRow[]) =>
  rows.filter((a) => !bankAccountRowIsEmpty(a));

export function firstBankAccount<T extends { sortOrder: number }>(accounts: T[] | null | undefined): T | null {
  if (!accounts || accounts.length === 0) return null;
  return [...accounts].sort((a, b) => a.sortOrder - b.sortOrder)[0];
}
