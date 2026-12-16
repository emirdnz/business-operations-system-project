import type ExcelJS from "exceljs";

export type OrphanInvoiceRow = {
  gibInvoiceNo: string;
  issueDate: string;
  dueDate: string;
  taxNumber: string;
  accountCode: string | null;
  companyNameHint: string | null;
  invoiceType: "SATIS" | "ALIS" | "IADE" | "FASON_TEVKIFAT";
  netTotal: number;
  kdvAmount: number;
  kdvRate: number;
  totalAmount: number;
  tevkifatRate: string | null;
  tevkifatAmount: number;
  currency: string;
};

export function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object" && v !== null) {
    if ("text" in v && (v as { text?: unknown }).text != null) {
      return String((v as { text: unknown }).text).trim();
    }
    if ("result" in v) return String((v as { result?: unknown }).result ?? "").trim();
    if ("richText" in v && Array.isArray((v as { richText: { text: string }[] }).richText)) {
      return (v as { richText: { text: string }[] }).richText.map((t) => t.text).join("").trim();
    }
  }
  return String(v).trim();
}

export function cellNum(v: ExcelJS.CellValue): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  let t = cellText(v)
    .replace(/\s/g, "")
    .replace(/₺|TL|TRY/gi, "");
  const sonVirgul = t.lastIndexOf(",");
  const sonNokta = t.lastIndexOf(".");
  if (sonVirgul >= 0 && sonNokta > sonVirgul) t = t.replace(/,/g, "");
  else if (sonVirgul >= 0) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

export function cellDate(v: ExcelJS.CellValue): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v === "number" && Number.isFinite(v)) {
    const ms = Math.round((v - 25569) * 86400 * 1000);
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const t = cellText(v);
  if (!t) return null;
  const tr = t.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (tr) {
    const d = new Date(Number(tr[3]), Number(tr[2]) - 1, Number(tr[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
}

const HEADER_ALIASES: Record<string, string[]> = {
  gibInvoiceNo: ["gib fatura no", "gib no", "efatura no", "e-fatura no", "fatura no", "belge no", "gibinvoiceno"],
  issueDate: ["fatura tarihi", "düzenleme tarihi", "belge tarihi", "tarih", "issuedate"],
  dueDate: ["vade", "vade tarihi", "ödeme tarihi", "duedate"],
  taxNumber: ["vkn", "tckn", "vergi no", "vergi numarası", "taxnumber", "vergi kimlik no"],
  accountCode: [
    "muhasebe kodu",
    "hesap kodu",
    "account code",
    "accountcode",
    "cari kod",
    "cari kodu",
    "hesap no",
  ],
  companyName: ["ünvan", "unvan", "firma", "cari", "müşteri", "tedarikçi", "companyname", "firma adı"],
  netTotal: ["net tutar", "ara toplam", "matrah", "kdv hariç", "nettotal", "subtotal"],
  kdvAmount: ["kdv", "kdv tutarı", "kdv tutari", "kdvamount", "vergi tutarı"],
  kdvRate: ["kdv oranı", "kdv orani", "kdv %", "oran", "kdvrate"],
  totalAmount: ["genel toplam", "toplam tutar", "ödenecek tutar", "brut tutar", "brüt tutar", "kdv dahil", "totalamount"],
  invoiceType: ["tip", "fatura tipi", "fatura türü", "tur", "invoicetype"],
  tevkifatRate: ["tevkifat oranı", "tevkifat orani", "tevkifat"],
  tevkifatAmount: ["tevkifat tutarı", "tevkifat tutari"],
  currency: ["para birimi", "döviz", "currency"],
};

function normHeader(h: string): string {
  return h
    .toLocaleLowerCase("tr")
    .replace(/\s+/g, " ")
    .trim();
}

export function mapInvoiceHeaders(headerRow: ExcelJS.Row): Map<number, string> {
  const map = new Map<number, string>();
  headerRow.eachCell((cell, colNumber) => {
    const header = normHeader(cellText(cell.value));
    if (!header) return;
    let enIyi: { key: string; uzunluk: number } | null = null;
    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
      for (const a of aliases) {
        const uzunluk = header === a ? Number.MAX_SAFE_INTEGER : header.includes(a) ? a.length : 0;
        if (uzunluk > (enIyi?.uzunluk ?? 0)) enIyi = { key, uzunluk };
      }
    }
    if (enIyi) map.set(colNumber, enIyi.key);
  });
  return map;
}

export function parseInvoiceType(raw: string): OrphanInvoiceRow["invoiceType"] {
  const t = raw.toLocaleUpperCase("tr").replace(/İ/g, "I");
  if (t.includes("IADE") || t.includes("İADE")) return "IADE";
  if (t.includes("ALIS") || t.includes("ALIŞ") || t.includes("PURCHASE") || t.includes("GIDER")) return "ALIS";
  if (t.includes("FASON") || t.includes("TEVKIF")) return "FASON_TEVKIFAT";
  if (t.includes("SATIS") || t.includes("SATIŞ") || t.includes("SALES")) return "SATIS";
  return "ALIS";
}
