import { prisma } from "@/lib/prisma";
import type { jsPDF } from "jspdf";
import { bankNameUpper } from "@/lib/bank-text";

export type CompanyBankAccountDto = {
  id: string;
  bankName: string;
  branchName: string | null;
  accountName: string | null;
  iban: string;
  currency: string;
  isDefault: boolean;
  sortOrder: number;
};

export function formatIbanDisplay(iban: string): string {
  const clean = iban.replace(/\s+/g, "").toUpperCase();
  const withTR = /^\d/.test(clean) ? "TR" + clean : clean;
  return withTR.replace(/(.{4})/g, "$1 ").trim();
}

export function formatBankAccountLine(account: CompanyBankAccountDto): string {
  const parts = [account.bankName];
  if (account.branchName) parts.push(account.branchName);
  if (account.accountName) parts.push(account.accountName);
  parts.push(formatIbanDisplay(account.iban));
  if (account.currency && account.currency !== "TRY") parts.push(`(${account.currency})`);
  return parts.join(" — ");
}

export async function getActiveCompanyBankAccounts(): Promise<CompanyBankAccountDto[]> {
  const rows = await prisma.companyBankAccount.findMany({
    where: { isActive: true },
    orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      bankName: true,
      branchName: true,
      accountName: true,
      iban: true,
      currency: true,
      isDefault: true,
      sortOrder: true,
    },
  });
  return rows.map((r) => ({ ...r, bankName: bankNameUpper(r.bankName), branchName: bankNameUpper(r.branchName) }));
}

export function buildBankAccountsHtml(
  accounts: CompanyBankAccountDto[],
  esc: (s: string | null | undefined) => string
): string {
  if (accounts.length === 0) return "";

  const rows = accounts
    .map(
      (a) => `<tr>
        <td>${esc(a.bankName)}${a.branchName ? ` <span style="color:#64748b">/ ${esc(a.branchName)}</span>` : ""}</td>
        <td>${esc(a.accountName || "—")}</td>
        <td style="font-family:monospace;font-size:12px;">${esc(formatIbanDisplay(a.iban))}</td>
        <td>${esc(a.currency)}${a.isDefault ? ' <strong style="color:#0284c7">(Varsayılan)</strong>' : ""}</td>
      </tr>`
    )
    .join("");

  return `
  <h2>Banka Hesaplarımız</h2>
  <table>
    <thead>
      <tr>
        <th>Banka / Şube</th>
        <th>Hesap Adı</th>
        <th>IBAN</th>
        <th>Para Birimi</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export function appendBankAccountsToPdf(
  doc: jsPDF,
  accounts: CompanyBankAccountDto[],
  startY: number,
  pageBottom = 280
): number {
  if (accounts.length === 0) return startY;

  let y = startY + 6;
  if (y > pageBottom - 20) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("Roboto", "bold");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("BANKA HESAPLARIMIZ", 15, y);
  y += 5;

  doc.setFont("Roboto", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);

  for (const account of accounts) {
    const line = formatBankAccountLine(account);
    const wrapped = doc.splitTextToSize(line, 180);
    if (y + wrapped.length * 4 > pageBottom) {
      doc.addPage();
      y = 20;
    }
    doc.text(wrapped, 15, y);
    y += wrapped.length * 4 + 1.5;
  }

  return y;
}

export function buildOrderPaymentBankText(accounts: CompanyBankAccountDto[]): string {
  if (accounts.length === 0) return "Banka havalesi";
  const defaultAccount = accounts.find((a) => a.isDefault) ?? accounts[0];
  return `${defaultAccount.bankName} — ${formatIbanDisplay(defaultAccount.iban)}`;
}

export function buildOrderPaymentBankPdfLines(accounts: CompanyBankAccountDto[]): string[] {
  if (accounts.length === 0) return ["Banka havalesi"];
  return accounts.map((a) => formatBankAccountLine(a));
}
