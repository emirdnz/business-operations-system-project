import { jsPDF } from "jspdf";
import autoTable, { ColumnInput } from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { appendBankAccountsToPdf } from "@/lib/company-bank-accounts";
import { reportBankAccounts } from "./report-bank-accounts";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import fs from "fs";
import path from "path";
import type { ReportResult, ReportRow } from "./types";

const fontRegularPath = path.join(process.cwd(), "public", "fonts", "Roboto-Regular.ttf");
const fontMediumPath = path.join(process.cwd(), "public", "fonts", "Roboto-Medium.ttf");
let regularBase64 = "";
let mediumBase64 = "";

try {
  regularBase64 = fs.readFileSync(fontRegularPath).toString("base64");
  mediumBase64 = fs.readFileSync(fontMediumPath).toString("base64");
} catch (e) {
  console.error("Failed to load Roboto fonts:", e);
}

const CARI_COLUMN_CONFIG: Record<
  string,
  { width?: number; halign?: "left" | "center" | "right" }
> = {
  Kodu:      { width: 22,  halign: "left" },
  Unvan:     { width: 68,  halign: "left" },
  Tip:       { width: 22,  halign: "center" },
  İletişim:  { width: 38,  halign: "left" },
  Telefon:   { width: 30,  halign: "left" },
  EPosta:    { width: 52,  halign: "left" },
  Durum:     { width: 22,  halign: "center" },
  Segment:   { width: 18,  halign: "center" },
};

export async function renderPdf(result: ReportResult, isDemo = false): Promise<Uint8Array> {
  const company = await getCompanySettings(isDemo);
  const companyName = companyNameOf(company);
  const companyAddr = company?.address ?? "";
  const companyPhone = company?.phone ?? "";
  const companyTax =
    company?.taxOffice && company?.taxNumber
      ? `${company.taxOffice} VD — ${company.taxNumber}`
      : "";

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  if (regularBase64) {
    doc.addFileToVFS("Roboto-Regular.ttf", regularBase64);
    doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  }
  if (mediumBase64) {
    doc.addFileToVFS("Roboto-Medium.ttf", mediumBase64);
    doc.addFont("Roboto-Medium.ttf", "Roboto", "bold");
  }
  doc.setFont("Roboto");

  doc.setFontSize(16);
  doc.setFont("Roboto", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(companyName, 15, 20);

  doc.setFontSize(9);
  doc.setFont("Roboto", "normal");
  doc.setTextColor(100, 116, 139);
  let yPos = 26;
  if (companyAddr)  { doc.text(companyAddr, 15, yPos);           yPos += 5; }
  if (companyPhone) { doc.text(`Tel: ${companyPhone}`, 15, yPos); yPos += 5; }
  if (companyTax)   { doc.text(`Vergi Dairesi: ${companyTax}`, 15, yPos); yPos += 5; }

  doc.setFontSize(14);
  doc.setFont("Roboto", "bold");
  doc.setTextColor(30, 64, 175);
  doc.text(result.title, 282, 20, { align: "right" });

  doc.setFontSize(9);
  doc.setFont("Roboto", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`Rapor Tarihi: ${new Date().toLocaleDateString("tr-TR")}`, 282, 26, { align: "right" });
  doc.text(`Filtre: ${result.filterLabel}`, 282, 31, { align: "right" });

  yPos = Math.max(yPos, 36) + 5;

  if (result.summaries.length > 0) {
    doc.setFontSize(10);
    doc.setFont("Roboto", "bold");
    doc.setTextColor(2, 132, 199);
    doc.text("ÖZET METRİKLER", 15, yPos);
    yPos += 6;

    let currentX = 15;
    for (const s of result.summaries) {
      doc.setFontSize(8);
      doc.setFont("Roboto", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(s.label.toUpperCase(), currentX, yPos);

      doc.setFontSize(11);
      doc.setFont("Roboto", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(s.value, currentX, yPos + 5);

      currentX += 50;
      if (currentX > 250) {
        currentX = 15;
        yPos += 12;
      }
    }
    yPos += 12;
    if (currentX !== 15) yPos += 2;
  }

  const allKeys = result.rows.length > 0 ? Object.keys(result.rows[0]) : [];
  const visibleKeys = allKeys.filter((k) => !k.endsWith("Kodu"));

  const isCariReport = result.title === "Cari Hesap Raporu";

  const columnStyles: Record<string, { cellWidth?: number; halign?: "left" | "center" | "right"; overflow?: "ellipsize" | "linebreak" | "hidden" | "visible" | "pages" }> = {};
  const columns: ColumnInput[] = visibleKeys.map((k) => {
    const cfg = isCariReport ? CARI_COLUMN_CONFIG[k] : undefined;
    columnStyles[k] = {
      halign: cfg?.halign ?? (
        ["Durum", "Tip", "Segment"].includes(k) ? "center" :
        ["Tutar", "Bakiye", "Miktar", "VadeGün"].includes(k) ? "right" : "left"
      ),
      ...(cfg?.width !== undefined ? { cellWidth: cfg.width } : {}),
      overflow: "ellipsize",
    };
    return { header: k, dataKey: k };
  });

  const tableBody = (result.rows as ReportRow[]).map((r) =>
    Object.fromEntries(visibleKeys.map((k) => [k, String((r as any)[k] ?? "")]))
  );

  autoTable(doc, {
    startY: yPos + 2,
    columns,
    body: tableBody,
    theme: "grid",
    styles: {
      font: "Roboto",
      fontSize: isCariReport ? 8 : 9,
      cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: "ellipsize",
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: isCariReport ? 8 : 9,
      halign: "center",
      cellPadding: { top: 3, bottom: 3, left: 3, right: 3 },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: columnStyles as any,
    margin: { left: 15, right: 15 },
    showHead: "everyPage",
    tableLineColor: [203, 213, 225],
    tableLineWidth: 0.3,
  });

  const finalY = (doc as any).lastAutoTable.finalY + 15;

  const bankAccounts = await reportBankAccounts(result);
  if (bankAccounts.length > 0) appendBankAccountsToPdf(doc, bankAccounts, finalY, 190);

  return new Uint8Array(doc.output("arraybuffer"));
}
