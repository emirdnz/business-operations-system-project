import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import {
  getActiveCompanyBankAccounts,
  formatIbanDisplay,
  type CompanyBankAccountDto,
} from "@/lib/company-bank-accounts";
import { getCompanySettings } from "@/lib/settings-service";
import { companyInitials, companyNameOf } from "@/lib/company-brand";
import { summarizeDealContacts } from "@/lib/deal-contacts";
import { quotePartyName } from "@/lib/quote-party";
import { orderPartyName } from "@/lib/order-party";
import { orderStatus } from "@/lib/constants";
import { fmtDate } from "@/lib/print-kernel";
import { formatPhone } from "@/lib/phone";
import { normalizeLogoScale } from "@/lib/logo-fit";
import { EXPENSE_FIELDS, readExpenseAmounts, type ExpenseFieldKey } from "@/lib/export-expenses";

const C = {
  ink: "FF111111",
  dark: "FF0F172A",
  slate700: "FF334155",
  slate600: "FF475569",
  slate500: "FF64748B",
  slate400: "FF94A3B8",
  line: "FFCBD5E1",
  thBg: "FFF1F5F9",
  logoBg: "FFF8FAFC",
  blue: "FF0284C7",
  rose: "FF9F1239",
  roseBg: "FFFFF1F2",
};
const FONT = "Segoe UI";
const MONO = "Consolas";
const WIDTHS = [9, 18, 16, 37, 19, 11, 16, 19];
const LAST = WIDTHS.length;
const DESC_COL = 4;

type MoneyStyle = "symbol" | "code";

type DocLine = {
  lineNo: number;
  code: string;
  partyCode: string;
  description: string;
  material: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

type DocTotal = { label: string; value: number; numFmt: string; kind: "line" | "expense" | "grand" | "info" };

type ContactValue = { kind: "contact"; name: string; phone: string; email: string };
type MetaValue = string | ContactValue;

type DocNote = { text: string; tone?: "bold" | "alert" };

type DocSignature = { label: string; company: string };

type CompanyInfo = {
  companyName: string;
  address?: string | null;
  phone?: string | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  logo?: string | null;
  logoScale?: number | null;
};

type ExcelDoc = {
  sheetName: string;
  docTitle: string;
  docNo: string;
  company: CompanyInfo | null;
  meta: [string, MetaValue][];
  itemsTitle: string;
  partyCodeLabel: string;
  currency: string;
  money: MoneyStyle;
  lines: DocLine[];
  totals: DocTotal[];
  notes: DocNote[];
  noteTags: string[];
  banks: CompanyBankAccountDto[];
  signatures: [DocSignature, DocSignature];
};

const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€", GBP: "£" };

function moneyNumFmt(currency: string, style: MoneyStyle, approx = false): string {
  const pre = approx ? "≈ " : "";
  if (style === "symbol" && CURRENCY_SYMBOL[currency]) return `"${pre}${CURRENCY_SYMBOL[currency]}"#,##0.00`;
  const code = approx && currency === "TRY" && style === "code" ? "TL" : currency;
  return `${pre ? `"${pre}"` : ""}#,##0.00 "${code}"`;
}

const STANDARD_TERMS = [
  "• Fiyatlarımıza KDV dahil değildir.",
  "• Teslimat detayları karşılıklı olarak görüşülüp anlaşılacaktır.",
];

function noteRows(notes: string | null | undefined): DocNote[] {
  return [
    ...(notes ? [...notes.split("\n").map((text) => ({ text })), { text: "" }] : []),
    { text: "Standart Koşullar:", tone: "bold" as const },
    ...STANDARD_TERMS.map((text) => ({ text })),
  ];
}

function expenseRows(source: Partial<Record<ExpenseFieldKey, unknown>>, fx: number) {
  const amounts = readExpenseAmounts(source);
  return EXPENSE_FIELDS.filter((f) => amounts[f.key] > 0).map((f) => ({ label: f.label, value: amounts[f.key] / fx }));
}

function findHistoryEvent(historyJson: unknown, match: (action: string) => boolean) {
  let user = "Bilinmeyen Kullanıcı";
  let date = "";
  try {
    const history = (Array.isArray(historyJson) ? historyJson : []) as {
      action?: string;
      userName?: string;
      date?: string;
    }[];
    const ev = history
      .slice()
      .reverse()
      .find((e) => e.action && match(e.action));
    if (ev) {
      user = ev.userName || user;
      date = ev.date ? fmtDate(new Date(ev.date)) : "";
    }
  } catch {}
  return { user, date };
}

export type Logo = { base64: string; extension: "png" | "jpeg"; width: number; height: number };

function imageSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

export function loadLogo(setting?: string | null): Logo | null {
  try {
    const m = setting?.match(/^data:image\/(png|jpe?g);base64,(.+)$/);
    if (!m) return null;
    const buf = Buffer.from(m[2], "base64");
    const size = imageSize(buf);
    if (!size || !size.width || !size.height) return null;
    return { base64: buf.toString("base64"), extension: buf[0] === 0xff ? "jpeg" : "png", ...size };
  } catch {
    return null;
  }
}

const HEADER_ROWS = 3;

async function renderDocXlsx(d: ExcelDoc): Promise<Buffer> {
  const co = d.company;
  const companyName = companyNameOf(co);

  const wb = new ExcelJS.Workbook();
  wb.creator = companyName;
  wb.created = new Date();
  const ws = wb.addWorksheet(d.sheetName, {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      horizontalCentered: true,
      margins: { left: 0.3, right: 0.3, top: 0.32, bottom: 0.32, header: 0, footer: 0 },
    },
  });
  ws.columns = WIDTHS.map((width) => ({ width }));

  const solid = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
  const font = (size: number, color = C.ink, bold = false, name = FONT): Partial<ExcelJS.Font> => ({
    name,
    size,
    bold,
    color: { argb: color },
  });
  const edge = (style: ExcelJS.BorderStyle, argb: string): Partial<ExcelJS.Border> => ({ style, color: { argb } });
  const LEFT: Partial<ExcelJS.Alignment> = { horizontal: "left", vertical: "middle", indent: 1 };
  const RIGHT: Partial<ExcelJS.Alignment> = { horizontal: "right", vertical: "middle", indent: 1 };
  const CENTER: Partial<ExcelJS.Alignment> = { horizontal: "center", vertical: "middle" };

  const addBorder = (r: number, c: number, b: Partial<ExcelJS.Borders>) => {
    const cell = ws.getCell(r, c);
    cell.border = { ...cell.border, ...b };
  };

  const wrapLater: { r: number; from: number; to: number }[] = [];
  const merge = (r1: number, c1: number, r2: number, c2: number) => {
    if (r2 === r1 && c2 === c1) return;
    ws.mergeCellsWithoutStyle(r1, c1, r2, c2);
    if (r1 === r2) wrapLater.push({ r: r1, from: c1, to: c2 });
  };
  const put = (
    r: number,
    c1: number,
    c2: number,
    value: ExcelJS.CellValue,
    f: Partial<ExcelJS.Font>,
    align: Partial<ExcelJS.Alignment>,
    fill?: ExcelJS.Fill,
  ) => {
    merge(r, c1, r, c2);
    const cell = ws.getCell(r, c1);
    cell.value = value;
    cell.font = f;
    cell.alignment = align;
    if (fill) for (let c = c1; c <= c2; c++) ws.getCell(r, c).fill = fill;
    return cell;
  };

  let r = 0;
  const next = (height: number) => {
    r++;
    ws.getRow(r).height = height;
    return r;
  };
  const section = (title: string) => {
    next(8);
    const rr = next(18);
    put(rr, 1, LAST, title.toLocaleUpperCase("tr-TR"), font(9, C.slate600, true), { ...LEFT, indent: 0 });
  };
  const grid = edge("thin", C.line);
  const gridAll = { top: grid, bottom: grid, left: grid, right: grid };

  next(26);
  next(19);
  next(19);
  merge(1, 1, HEADER_ROWS, 2);
  for (let rr = 1; rr <= HEADER_ROWS; rr++) for (let c = 1; c <= 2; c++) ws.getCell(rr, c).fill = solid(C.logoBg);
  put(1, 3, 6, companyName, font(14, C.ink, true), LEFT);
  put(2, 3, 6, co?.address || "-", font(8.5, C.slate600), LEFT);
  put(
    3,
    3,
    6,
    `Tel: ${co?.phone || "-"}   |   V.D.: ${co?.taxOffice || "-"}  |  Vergi No: ${co?.taxNumber || "-"}`,
    font(8.5, C.slate600),
    LEFT,
  );
  const boxLine = edge("thin", C.slate400);
  for (let c = 1; c <= 6; c++) {
    addBorder(1, c, { top: boxLine });
    addBorder(HEADER_ROWS, c, { bottom: boxLine });
  }
  for (let rr = 1; rr <= HEADER_ROWS; rr++) {
    addBorder(rr, 1, { left: boxLine });
    addBorder(rr, 2, { right: boxLine });
    addBorder(rr, 6, { right: boxLine });
  }
  for (let c = 3; c <= 6; c++) {
    addBorder(1, c, { bottom: boxLine });
    addBorder(2, c, { bottom: edge("thin", C.line) });
  }
  merge(1, 7, 2, LAST);
  const title = ws.getCell(1, 7);
  title.value = d.docTitle;
  title.font = font(18, C.ink, true);
  title.alignment = { horizontal: "right", vertical: "bottom" };
  put(HEADER_ROWS, 7, LAST, d.docNo, font(12, C.blue, true, MONO), { horizontal: "right", vertical: "top" });
  const underline = next(6);
  for (let c = 1; c <= LAST; c++) addBorder(underline, c, { bottom: edge("medium", C.dark) });
  next(8);

  const dashed = edge("dashed", C.line);
  const metaValue = (v: MetaValue): { value: ExcelJS.CellValue; lines: number } => {
    if (typeof v === "string") return { value: v || "—", lines: Math.max(1, v.split("\n").length) };
    const parts: ExcelJS.RichText[] = [{ text: v.name || "—", font: font(10, C.ink, true) }];
    const phone = formatPhone(v.phone);
    if (phone) parts.push({ text: "\nTEL          ", font: font(7.5, C.slate400) }, { text: phone, font: font(9, C.slate700) });
    if (v.email) parts.push({ text: "\nE-POSTA   ", font: font(7.5, C.slate400) }, { text: v.email, font: font(9, C.slate700) });
    return { value: { richText: parts }, lines: 1 + (phone ? 1 : 0) + (v.email ? 1 : 0) };
  };
  for (let i = 0; i < d.meta.length; i += 2) {
    const pair = [d.meta[i], d.meta[i + 1]] as const;
    const values = pair.map((m) => (m ? metaValue(m[1]) : null));
    const labelRow = next(15);
    const valueRow = next(Math.max(...values.map((v) => (v ? v.lines * 14 + 4 : 18)), 18));
    pair.forEach((m, side) => {
      const [c1, c2] = side === 0 ? [1, 4] : [5, LAST];
      if (m) {
        put(labelRow, c1, c2, m[0].toLocaleUpperCase("tr-TR"), font(7.5, C.slate400), { ...LEFT, vertical: "bottom" });
        const v = values[side]!;
        put(valueRow, c1, c2, v.value, font(10, C.ink, true), { ...LEFT, wrapText: v.lines > 1 });
      }
      for (let c = c1; c <= c2; c++) {
        addBorder(labelRow, c, { bottom: dashed });
        addBorder(valueRow, c, { bottom: dashed });
      }
    });
  }

  section(d.itemsTitle);
  const head = next(26);
  const colAlign = (i: number) => (i === 0 ? CENTER : i >= 5 ? RIGHT : LEFT);
  [
    "Kalem (Satır)",
    "Stok Kodu",
    d.partyCodeLabel,
    "Ürün / İş Açıklaması",
    "Malzeme Tipi",
    "Adet",
    "Birim Fiyat",
    "Toplam",
  ].forEach((text, i) => {
    const cell = put(head, i + 1, i + 1, text.toLocaleUpperCase("tr-TR"), font(8, C.slate600, true), { ...colAlign(i), wrapText: true }, solid(C.thBg));
    cell.border = gridAll;
  });

  const mf = moneyNumFmt(d.currency, d.money);
  if (d.lines.length === 0) {
    const rr = next(20);
    put(rr, 1, LAST, "Kayıtlı ürün bulunamadı.", font(9, C.slate400), CENTER);
    for (let c = 1; c <= LAST; c++) ws.getCell(rr, c).border = gridAll;
  }
  const descWidth = WIDTHS[DESC_COL - 1];
  d.lines.forEach((l) => {
    const descLines = Math.max(1, Math.ceil((l.description.length * (9 / 11)) / (descWidth * 0.9)));
    const rr = next(Math.max(18, descLines * 13 + 5));
    const values: ExcelJS.CellValue[] = [l.lineNo, l.code, l.partyCode, l.description, l.material, l.quantity, l.unitPrice, l.total];
    values.forEach((v, c) => {
      const cell = put(rr, c + 1, c + 1, v, font(9, C.ink, c === 7), { ...colAlign(c), wrapText: c === DESC_COL - 1 && descLines > 1 });
      if (c === 5) cell.numFmt = Number.isInteger(l.quantity) ? "#,##0" : "#,##0.###";
      if (c === 6 || c === 7) cell.numFmt = mf;
      cell.border = gridAll;
    });
  });

  next(6);
  for (const t of d.totals) {
    const grand = t.kind === "grand";
    const info = t.kind === "info";
    const rr = next(grand ? 24 : info ? 16 : 17);
    const labelFont = grand
      ? font(11, C.dark, true)
      : info
        ? font(7.5, C.slate500, true)
        : font(8, t.kind === "expense" ? C.slate600 : C.slate500, true);
    const valueFont = grand ? font(12, C.dark, true) : info ? font(9, C.slate500) : font(9, C.slate600);
    put(rr, 6, 7, t.label.toLocaleUpperCase("tr-TR"), labelFont, RIGHT);
    const v = put(rr, LAST, LAST, t.value, valueFont, RIGHT);
    v.numFmt = t.numFmt;
    if (grand) for (let c = 6; c <= LAST; c++) addBorder(rr, c, { top: edge("medium", C.dark) });
  }

  section("Notlar / Açıklama");
  const notesStart = r + 1;
  if (d.noteTags.length > 0) {
    const tr = next(20);
    const parts: ExcelJS.RichText[] = [];
    d.noteTags.forEach((tag, i) => {
      if (i > 0) parts.push({ text: "     ", font: font(9) });
      parts.push({ text: `● ${tag}`, font: font(9, C.slate700, true) });
    });
    put(tr, 1, LAST, { richText: parts }, font(9, C.slate700, true), LEFT, solid(C.thBg));
  }
  for (const n of d.notes) {
    const rr = next(n.text ? 15 : 7);
    const f = n.tone === "alert" ? font(9, C.rose, true) : n.tone === "bold" ? font(9, C.ink, true) : font(9, C.ink);
    put(rr, 1, LAST, n.text, f, LEFT, n.tone === "alert" ? solid(C.roseBg) : undefined);
  }
  for (let rr = notesStart; rr <= r; rr++) {
    addBorder(rr, 1, { left: grid });
    addBorder(rr, LAST, { right: grid });
  }
  for (let c = 1; c <= LAST; c++) {
    addBorder(notesStart, c, { top: grid });
    addBorder(r, c, { bottom: grid });
  }

  if (d.banks.length > 0) {
    section("Banka Hesaplarımız");
    const bh = next(22);
    (
      [
        [1, 2, "Banka / Şube"],
        [3, 4, "Hesap Adı"],
        [5, 7, "IBAN"],
        [8, 8, "Para Birimi"],
      ] as const
    ).forEach(([c1, c2, text]) => put(bh, c1, c2, text.toLocaleUpperCase("tr-TR"), font(8, C.slate600, true), LEFT, solid(C.thBg)));
    for (let c = 1; c <= LAST; c++) ws.getCell(bh, c).border = gridAll;
    d.banks.forEach((b) => {
      const rr = next(18);
      const bankParts: ExcelJS.RichText[] = [{ text: b.bankName, font: font(9) }];
      if (b.branchName) bankParts.push({ text: ` / ${b.branchName}`, font: font(9, C.slate500) });
      put(rr, 1, 2, { richText: bankParts }, font(9), LEFT);
      put(rr, 3, 4, b.accountName || "—", font(9), LEFT);
      put(rr, 5, 7, formatIbanDisplay(b.iban), font(9, C.ink, false, MONO), LEFT);
      const curParts: ExcelJS.RichText[] = [{ text: b.currency, font: font(9) }];
      if (b.isDefault) curParts.push({ text: " (Varsayılan)", font: font(9, C.blue, true) });
      put(rr, 8, 8, { richText: curParts }, font(9), LEFT);
      for (let c = 1; c <= LAST; c++) ws.getCell(rr, c).border = gridAll;
    });
  }

  next(20);
  const sigLabel = next(16);
  const sigName = next(16);
  next(16);
  for (const [c1, c2, sig] of [
    [1, 3, d.signatures[0]],
    [6, LAST, d.signatures[1]],
  ] as const) {
    put(sigLabel, c1, c2, sig.label, font(8.5, C.slate500), CENTER);
    put(sigName, c1, c2, sig.company, font(8.5, C.slate500, true), CENTER);
    for (let c = c1; c <= c2; c++) addBorder(sigLabel, c, { top: edge("thin", C.slate600) });
  }

  ws.pageSetup.printArea = `A1:H${r}`;
  sarUzunBirlesikler(ws, wrapLater);
  const logo = loadLogo(co?.logo);
  if (logo) placeLogo(wb, ws, logo, normalizeLogoScale(co?.logoScale));
  else {
    const ph = ws.getCell(1, 1);
    ph.value = companyInitials(companyName);
    ph.font = font(16, C.dark, true);
    ph.alignment = CENTER;
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function placeLogo(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, logo: Logo, logoScale = 100) {
  const colPx = (w: number) => Math.round(w * 7 + 5);
  const rowHeights = Array.from({ length: HEADER_ROWS }, (_, i) => ((ws.getRow(i + 1).height ?? 15) * 96) / 72);
  const boxW = colPx(WIDTHS[0]) + colPx(WIDTHS[1]);
  const boxH = rowHeights.reduce((s, h) => s + h, 0);
  const scale = Math.min((boxW - 24) / logo.width, (boxH - 12) / logo.height) * (logoScale / 100);
  const w = Math.round(logo.width * scale);
  const h = Math.round(logo.height * scale);
  let x = (boxW - w) / 2;
  let y = (boxH - h) / 2;
  let col = 0;
  if (x >= colPx(WIDTHS[0])) {
    x -= colPx(WIDTHS[0]);
    col = 1;
  }
  let row = 0;
  while (row < HEADER_ROWS - 1 && y >= rowHeights[row]) {
    y -= rowHeights[row];
    row++;
  }
  const EMU = 9525;
  const imageId = wb.addImage({ base64: logo.base64, extension: logo.extension });
  ws.addImage(imageId, {
    tl: { nativeCol: col, nativeColOff: Math.round(x * EMU), nativeRow: row, nativeRowOff: Math.round(y * EMU) } as unknown as ExcelJS.Anchor,
    ext: { width: w, height: h },
    editAs: "oneCell",
  });
}

function sarUzunBirlesikler(ws: ExcelJS.Worksheet, cells: { r: number; from: number; to: number }[]) {
  for (const { r, from, to } of cells) {
    const cell = ws.getCell(r, from);
    if (typeof cell.value !== "string" || !cell.value) continue;
    let width = 0;
    for (let c = from; c <= to; c++) width += ws.getColumn(c).width ?? 10;
    const sizeRatio = (cell.font?.size ?? 11) / 11;
    const lines = cell.value
      .split("\n")
      .reduce((t, part) => t + Math.max(1, Math.ceil((part.length * sizeRatio) / (width * 0.9))), 0);
    if (lines < 2) continue;
    cell.alignment = { ...cell.alignment, wrapText: true };
    const row = ws.getRow(r);
    row.height = Math.max(row.height ?? 0, lines * 14 + 4);
  }
}

export async function buildQuoteExcel(
  quoteId: string,
  isDemo: boolean,
): Promise<{ buffer: Buffer; fileName: string } | null> {
  const quote = await prisma.quote.findFirst({
    where: { id: quoteId, isDemo, deletedAt: null },
    include: {
      customer: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      supplier: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      items: true,
      dealContacts: { include: { customerContact: { select: { name: true, title: true } } } },
    },
  });
  if (!quote) return null;

  const contacts = summarizeDealContacts(quote.dealContacts);
  const party = quotePartyName(quote);
  const partyRecord = quote.partyType === "TEDARIKCI" ? quote.supplier : quote.customer;
  const paymentDays = quote.paymentTermDays || partyRecord?.paymentTermDays || 0;
  const vadeText = paymentDays > 0 ? `Fatura tarihinden itibaren ${paymentDays} gün` : "BELİRTİLMEMİŞ";
  const leadText = quote.leadTimeDays ? `${quote.leadTimeDays} Gün` : "-";
  const companySettings = await getCompanySettings(isDemo);
  const companyName = companyNameOf(companySettings);

  const lines: DocLine[] = quote.items.map((it, idx) => {
    const unitPrice = Number(it.unitPrice) || 0;
    return {
      lineNo: it.lineNo || (idx + 1) * 10,
      code: it.productCode || "-",
      partyCode: it.partyProductCode || "-",
      description: `${it.description}${it.platingCost > 0 ? " - kaplama dahil" : ""}`,
      material: it.materialType || "-",
      quantity: it.quantity || 0,
      unitPrice,
      total: (it.quantity || 0) * unitPrice,
    };
  });

  const cur = quote.currency;
  const rate = Number(quote.exchangeRate) || 0;
  const hasRate = cur !== "TRY" && rate > 0;
  const expenses = expenseRows(quote, hasRate ? rate : 1);
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const grand = Number(quote.totalAmount);
  const mf = moneyNumFmt(cur, "symbol");

  const totals: DocTotal[] = [];
  if (expenses.length) {
    totals.push({ label: "Ara Toplam (Net)", value: subtotal, numFmt: mf, kind: "line" });
    for (const e of expenses) totals.push({ label: e.label, value: e.value, numFmt: mf, kind: "expense" });
    totals.push({ label: "Masraflı Ara Toplam", value: subtotal + expenses.reduce((s, e) => s + e.value, 0), numFmt: mf, kind: "line" });
  }
  totals.push({ label: "GENEL TOPLAM", value: grand, numFmt: mf, kind: "grand" });
  if (hasRate) {
    totals.push({ label: `(Kur: ${rate.toFixed(4)}) TL Karşılığı`, value: grand * rate, numFmt: moneyNumFmt("TRY", "symbol", true), kind: "info" });
  }

  const notes = noteRows(quote.notes);
  if (quote.status === "RED" && quote.lostReason) {
    const ev = findHistoryEvent(quote.historyJson, (a) => a.includes("Kaybedildi") || a.includes("Red"));
    notes.push(
      { text: "Teklif Reddedildi / Kaybedildi", tone: "alert" },
      { text: `Sebep: ${quote.lostReason}`, tone: "alert" },
      { text: `İşlem Yapan: ${ev.user}${ev.date ? ` — Tarih: ${ev.date}` : ""}`, tone: "alert" },
    );
  }

  const meta: [string, MetaValue][] = [
    ["Müşteri / Firma", party],
    ["İlgili Kişi / İletişim", { kind: "contact", name: contacts.primary || "—", phone: partyRecord?.phone || "", email: partyRecord?.email || "" }],
  ];
  if (contacts.additional.length > 0) meta.push(["Bilgi", contacts.additional.join("\n")]);
  meta.push(
    ["Oluşturma Tarihi", fmtDate(quote.createdAt)],
    ["Geçerlilik Tarihi", fmtDate(quote.validUntil)],
    ["Öngörülen Termin", leadText],
    ["Vade", vadeText],
  );

  const buffer = await renderDocXlsx({
    sheetName: "Teklif",
    docTitle: "TEKLİF FORMU",
    docNo: quote.quoteNo,
    company: companySettings,
    meta,
    itemsTitle: "Teklif Kalemleri",
    partyCodeLabel: quote.partyType === "TEDARIKCI" ? "Tedarikçi Kodu" : "Müşteri Kodu",
    currency: cur,
    money: "symbol",
    lines,
    totals,
    notes,
    noteTags: quote.noteTags,
    banks: [],
    signatures: [
      { label: quote.partyType === "TEDARIKCI" ? "Tedarikçi Onayı" : "Müşteri Onayı", company: party },
      { label: "Teklifi Hazırlayan", company: companyName },
    ],
  });
  return { buffer, fileName: `teklif_${quote.quoteNo}.xlsx` };
}

export async function buildOrderExcel(
  orderId: string,
  isDemo: boolean,
): Promise<{ buffer: Buffer; fileName: string } | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo, deletedAt: null },
    include: {
      customer: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      supplier: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      items: true,
      quote: { select: { exchangeRate: true, paymentTermDays: true } },
      dealContacts: { include: { customerContact: { select: { name: true, title: true } } } },
    },
  });
  if (!order) return null;

  const contacts = summarizeDealContacts(order.dealContacts);
  const party = orderPartyName(order);
  const partyRecord = order.partyType === "TEDARIKCI" ? order.supplier : order.customer;
  const paymentDays = order.quote?.paymentTermDays || partyRecord?.paymentTermDays || 0;
  const vadeText = paymentDays > 0 ? `Fatura tarihinden itibaren ${paymentDays} gün` : "BELİRTİLMEMİŞ";
  const companySettings = await getCompanySettings(isDemo);
  const companyName = companyNameOf(companySettings);

  const lines: DocLine[] = order.items.map((it, idx) => {
    const unitPrice = Number(it.unitPrice) || 0;
    return {
      lineNo: it.lineNo || (idx + 1) * 10,
      code: it.productCode || "-",
      partyCode: it.partyProductCode || "-",
      description: it.description,
      material: it.materialType || "-",
      quantity: it.quantity || 0,
      unitPrice,
      total: (it.quantity || 0) * unitPrice,
    };
  });

  const cur = order.currency;
  const rate = Number(order.quote?.exchangeRate) || 0;
  const hasRate = cur !== "TRY" && rate > 0;
  const expenses = expenseRows(order, hasRate ? rate : 1);
  const grand = Number(order.totalAmount);
  const mf = moneyNumFmt(cur, "code");

  const totals: DocTotal[] = [];
  if (expenses.length) {
    totals.push({ label: "Ara Toplam (Net)", value: lines.reduce((s, l) => s + l.total, 0), numFmt: mf, kind: "line" });
    for (const e of expenses) totals.push({ label: e.label, value: e.value, numFmt: mf, kind: "expense" });
  }
  totals.push({ label: "GENEL TOPLAM (KDV HARİÇ)", value: grand, numFmt: mf, kind: "grand" });
  if (hasRate) {
    totals.push({ label: `(Kur: ${rate.toFixed(4)}) TL Karşılığı`, value: grand * rate, numFmt: moneyNumFmt("TRY", "code", true), kind: "info" });
  }

  const notes = noteRows(order.notes);
  if (order.status === "IPTAL" && order.cancellationReason) {
    const ev = findHistoryEvent(order.historyJson, (a) => a.includes("İptal Edildi"));
    notes.push(
      { text: "Sipariş İptal Edildi", tone: "alert" },
      { text: `Sebep: ${order.cancellationReason}`, tone: "alert" },
      { text: `İptal Eden: ${ev.user}${ev.date ? ` — Tarih: ${ev.date}` : ""}`, tone: "alert" },
    );
  }

  const meta: [string, MetaValue][] = [
    ["Müşteri / Tedarikçi", party],
    ["İlgili Kişi / İletişim", { kind: "contact", name: contacts.primary || "—", phone: partyRecord?.phone || "", email: partyRecord?.email || "" }],
  ];
  if (contacts.additional.length > 0) meta.push(["Bilgi", contacts.additional.join("\n")]);
  meta.push(
    ["Sipariş Durumu", orderStatus(order.status).label],
    ["Oluşturma Tarihi", fmtDate(order.createdAt)],
    ["Termin Tarihi", fmtDate(order.dueDate)],
    ["Vade", vadeText],
  );

  const buffer = await renderDocXlsx({
    sheetName: "Sipariş",
    docTitle: "SİPARİŞ FORMU",
    docNo: order.orderNo,
    company: companySettings,
    meta,
    itemsTitle: "Sipariş Kalemleri",
    partyCodeLabel: order.partyType === "TEDARIKCI" ? "Tedarikçi Kodu" : "Müşteri Kodu",
    currency: cur,
    money: "code",
    lines,
    totals,
    notes,
    noteTags: order.noteTags,
    banks: await getActiveCompanyBankAccounts(),
    signatures: [
      { label: "Sipariş Veren / Onaylayan", company: party },
      { label: "İşleme Alan / Onaylayan", company: companyName },
    ],
  });
  return { buffer, fileName: `siparis_${order.orderNo}.xlsx` };
}
