import { buildBankAccountsHtml } from "@/lib/company-bank-accounts";
import { reportBankAccounts } from "./report-bank-accounts";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import type { ReportResult, ReportRow } from "./types";

function esc(s: string | null | undefined): string {
  if (!s) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function renderHtml(result: ReportResult, isDemo = false): Promise<string> {
  const company = await getCompanySettings(isDemo);
  const companyName = companyNameOf(company);
  const companyAddr = company?.address ?? "";
  const companyPhone = company?.phone ?? "";
  const companyTax = company?.taxOffice && company?.taxNumber
    ? `${company.taxOffice} VD — ${company.taxNumber}`
    : "";

  const bankAccounts = await reportBankAccounts(result);
  const bankHtml = buildBankAccountsHtml(bankAccounts, esc);

  const allKeys = result.rows.length > 0 ? Object.keys(result.rows[0]) : [];
  const visibleKeys = allKeys.filter((k) => !k.endsWith("Kodu"));

  const theadCells = visibleKeys.map((k) => `<th>${esc(k)}</th>`).join("");
  const tbody = (result.rows as ReportRow[])
    .map(
      (r, i) =>
        `<tr class="${i % 2 === 0 ? "even" : ""}">` +
        visibleKeys.map(k => `<td style="padding: 8px; border: 1px solid #ddd; font-size: 13px;">${esc(String((r as any)[k] ?? ""))}</td>`).join("") +
        `</tr>`
    )
    .join("");

  const summaryCards = result.summaries
    .map(
      (s) => `<div class="summary-card"><span class="s-label">${esc(s.label)}</span><span class="s-value">${esc(s.value)}</span></div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${companyName ? `${esc(companyName)} — ` : ""}${esc(result.title)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, 'Segoe UI', sans-serif; font-size: 13px; color: #1e293b; background: #f8fafc; }
    .page { max-width: 1100px; margin: 0 auto; padding: 2rem; }
    @media print { .page { padding: 0; } .no-print { display: none !important; } body { background: white; } }

    /* Header */
    .company-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 2px solid #e2e8f0; }
    .company-name { font-size: 1.25rem; font-weight: 700; color: #0f172a; }
    .company-info { font-size: 11px; color: #64748b; margin-top: 0.25rem; line-height: 1.6; }
    .report-meta { text-align: right; }
    .report-title { font-size: 1.1rem; font-weight: 700; color: #1d4ed8; }
    .report-date { font-size: 11px; color: #64748b; margin-top: 0.2rem; }
    .filter-badge { display: inline-block; margin-top: 0.4rem; padding: 2px 8px; background: #dbeafe; color: #1e40af; border-radius: 9999px; font-size: 10px; font-weight: 600; }

    /* Özet kartları */
    .summary-section { margin: 1.2rem 0; }
    .summary-section h2 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 0.6rem; }
    .summary-grid { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .summary-card { padding: 0.5rem 1rem; background: white; border: 1px solid #e2e8f0; border-radius: 0.5rem; min-width: 140px; }
    .s-label { display: block; font-size: 10px; color: #64748b; font-weight: 500; }
    .s-value { display: block; font-size: 1rem; font-weight: 700; color: #0f172a; }

    /* Tablo */
    .table-section h2 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 0.5rem; }
    .table-wrap { overflow-x: auto; border-radius: 0.5rem; border: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; background: white; font-size: 12px; }
    thead tr { background: #1e3a8a; color: white; }
    th { padding: 8px 10px; text-align: left; font-weight: 600; white-space: nowrap; }
    td { padding: 7px 10px; border-bottom: 1px solid #f1f5f9; }
    tr.even td { background: #f8fafc; }
    tr:hover td { background: #eff6ff; }
    .empty { text-align: center; padding: 2rem; color: #94a3b8; }

    /* Banka footer */
    .bank-footer { margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #e2e8f0; }
    .bank-footer h2 { font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 0.5rem; }
    .bank-footer table { font-size: 11px; }
    .bank-footer th { background: #f1f5f9; color: #475569; }
    .bank-footer td { background: white; }

    /* Yazdır butonu */
    .print-btn { position: fixed; bottom: 1.5rem; right: 1.5rem; background: #1d4ed8; color: white; border: none; padding: 0.6rem 1.2rem; border-radius: 0.5rem; font-size: 13px; font-weight: 600; cursor: pointer; box-shadow: 0 4px 12px rgb(29 78 216 / 0.35); }
    .print-btn:hover { background: #1e40af; }
  </style>
</head>
<body>
  <div class="page">
    <div class="company-header">
      <div>
        <div class="company-name">${esc(companyName)}</div>
        <div class="company-info">
          ${companyAddr ? esc(companyAddr) + "<br>" : ""}
          ${companyPhone ? "Tel: " + esc(companyPhone) + "<br>" : ""}
          ${companyTax ? esc(companyTax) : ""}
        </div>
      </div>
      <div class="report-meta">
        <div class="report-title">${esc(result.title)}</div>
        <div class="report-date">Oluşturma: ${new Date().toLocaleString("tr-TR")}</div>
        <div class="filter-badge">${esc(result.filterLabel)}</div>
      </div>
    </div>

    ${result.summaries.length > 0 ? `
    <div class="summary-section">
      <h2>Özet</h2>
      <div class="summary-grid">${summaryCards}</div>
    </div>` : ""}

    <div class="table-section">
      <h2>Detay — ${result.rows.length} kayıt</h2>
      <div class="table-wrap">
        ${result.rows.length > 0 ? `
        <table>
          <thead><tr>${theadCells}</tr></thead>
          <tbody>${tbody}</tbody>
        </table>` : `<p class="empty">Seçilen filtrelere ait kayıt bulunamadı.</p>`}
      </div>
    </div>

    ${bankHtml ? `<div class="bank-footer">${bankHtml}</div>` : ""}
  </div>

  <button class="print-btn no-print" onclick="window.print()">🖨️ Yazdır / PDF Kaydet</button>
</body>
</html>`;
}
