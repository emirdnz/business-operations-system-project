import { getActiveCompanyBankAccounts, type CompanyBankAccountDto } from "@/lib/company-bank-accounts";
import type { ReportResult } from "./types";

export async function reportBankAccounts(result: Pick<ReportResult, "hideBankAccounts">): Promise<CompanyBankAccountDto[]> {
  return result.hideBankAccounts ? [] : getActiveCompanyBankAccounts();
}
