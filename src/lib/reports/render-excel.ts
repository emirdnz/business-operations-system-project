import ExcelJS from "exceljs";
import { reportBankAccounts } from "./report-bank-accounts";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import { ortalaTumHucreler } from "@/lib/excel-style";
import { loadLogo } from "@/lib/document-excel";
import { placeExcelLogo } from "@/lib/logo-fit";
import type { ReportResult, ReportRow } from "./types";

const HEADER_LABELS: Record<string, string> = {
  VadeGün: "Vade (Gün)",
  ParaBirimi: "Para Birimi",
};
function headerLabel(key: string): string {
  return HEADER_LABELS[key] ?? key.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");
}
const isMoneyKey = (k: string) => /tutar|bakiye|toplam|fiyat|borç|alacak|maliyet/i.test(k) && !/adım|adet|sayı|kalem/i.test(k);
const isDateKey = (k: string) => /tarih/i.test(k);

export async function renderExcel(result: ReportResult, isDemo = false): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(result.title);

  ws.views = [{ showGridLines: false }];

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD5DCE8" } },
    bottom: { style: "thin", color: { argb: "FFD5DCE8" } },
    left: { style: "thin", color: { argb: "FFD5DCE8" } },
    right: { style: "thin", color: { argb: "FFD5DCE8" } },
  };

  const company = await getCompanySettings(isDemo);
  const companyName = companyNameOf(company);
  
  ws.getRow(1).height = 25;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 18;
  ws.getRow(4).height = 18;
  ws.getRow(5).height = 10;

  const allKeys = result.rows.length > 0 ? Object.keys(result.rows[0]) : ["Sütun1"];
  const visibleKeys = allKeys.filter((k) => !k.endsWith("Kodu"));
  
  const lastColIdx = Math.max(visibleKeys.length, 5);
  const getColLetter = (idx: number) => String.fromCharCode(64 + idx);
  const lastColLetter = getColLetter(lastColIdx);

  ws.mergeCells("A1:B4");

  ws.mergeCells(`C1:${lastColLetter}1`);
  ws.getCell("C1").value = `${companyName ? `${companyName} - ` : ""}${result.title.toUpperCase()}`;
  ws.getCell("C1").font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF0D1B2A" } };
  ws.getCell("C1").alignment = { vertical: "middle", horizontal: "left" };

  ws.mergeCells(`C2:${lastColLetter}2`);
  const companyInfoParts = [];
  if (company?.address) companyInfoParts.push(`Adres: ${company.address}`);
  if (company?.phone) companyInfoParts.push(`Tel: ${company.phone}`);
  if (company?.email) companyInfoParts.push(`E-posta: ${company.email}`);
  if (company?.taxOffice || company?.taxNumber) {
    companyInfoParts.push(
      [
        company?.taxOffice ? `V.Dairesi: ${company.taxOffice}` : null,
        company?.taxNumber ? `V.No: ${company.taxNumber}` : null,
      ]
        .filter(Boolean)
        .join(" | "),
    );
  }
  ws.getCell("C2").value = companyInfoParts.join(" | ");
  ws.getCell("C2").font = { name: "Calibri", size: 9, color: { argb: "FF8A9BB0" } };
  ws.getCell("C2").alignment = { vertical: "middle", horizontal: "left" };

  ws.mergeCells(`C3:${lastColLetter}3`);
  ws.getCell("C3").value = `Rapor: ${result.title} — Filtre: ${result.filterLabel}`;
  ws.getCell("C3").font = { name: "Calibri", size: 10, color: { argb: "FF4A5568" } };
  ws.getCell("C3").alignment = { vertical: "middle", horizontal: "left" };

  ws.mergeCells(`C4:${lastColLetter}4`);
  ws.getCell("C4").value = `Oluşturulma Tarihi: ${new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
  ws.getCell("C4").font = { name: "Calibri", size: 9, color: { argb: "FF8A9BB0" } };
  ws.getCell("C4").alignment = { vertical: "middle", horizontal: "left" };

  const thinBlack = { style: "thin" as const, color: { argb: "FF000000" } };
  const mediumBlack = { style: "medium" as const, color: { argb: "FF000000" } };
  for (let row = 1; row <= 4; row++) {
    for (let col = 1; col <= lastColIdx; col++) {
      const cell = ws.getRow(row).getCell(col);
      cell.border = {
        top: row === 1 ? mediumBlack : thinBlack,
        bottom: row === 4 ? mediumBlack : thinBlack,
        left: col === 1 ? mediumBlack : thinBlack,
        right: col === lastColIdx ? mediumBlack : thinBlack,
      };
    }
  }

  if (result.rows.length > 0) {

    const headerRow = ws.addRow(visibleKeys.map(headerLabel));
    headerRow.height = 25;
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10, name: "Calibri" };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0D1B2A" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF0D1B2A" } },
        bottom: { style: "thin", color: { argb: "FF0D1B2A" } },
        left: { style: "thin", color: { argb: "FF0D1B2A" } },
        right: { style: "thin", color: { argb: "FF0D1B2A" } },
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });

    let isEven = false;
    (result.rows as ReportRow[]).forEach((r) => {
      const vals = visibleKeys.map((k) => (r as any)[k] ?? "");
      const dataRow = ws.addRow(vals);
      dataRow.height = 22; 
      dataRow.eachCell((cell, colNumber) => {
        cell.font = { size: 10, name: "Calibri", color: { argb: "FF2C3E50" } }; 
        cell.border = thinBorder;
        
        if (isEven) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F6F6" } };
        } else {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
        }
        
        const val = cell.value;
        const colName = visibleKeys[colNumber - 1]?.toLowerCase() ?? "";

        if (colName.includes("vade")) {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.value = val !== null && val !== undefined ? String(val) : "";
        } else if (typeof val === 'number') {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.numFmt = isMoneyKey(visibleKeys[colNumber - 1] ?? "") ? '#,##0.00' : Number.isInteger(val) ? '#,##0' : '#,##0.00';
        } else if (typeof val === 'string') {
          if (!isNaN(Number(val)) && val.trim() !== '') {
            cell.value = Number(val);
            cell.alignment = { vertical: "middle", horizontal: "center" };
            cell.numFmt = Number.isInteger(Number(val)) ? '#,##0' : '#,##0.00';
          } else {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          }
        } else {
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      });
      isEven = !isEven;
    });

    ws.autoFilter = {
      from: { row: headerRow.number, column: 1 },
      to: { row: headerRow.number, column: visibleKeys.length }
    };

    ws.columns.forEach((col, idx) => {
      const key = visibleKeys[idx] ?? "";
      const colName = key.toLowerCase();

      if (isMoneyKey(key)) {
        col.width = 18;
      } else if (colName.includes("parabirimi") || colName.includes("para birimi")) {
        col.width = 13;
      } else if (colName.includes("vade")) {
        col.width = 13;
      } else if (isDateKey(key)) {
        col.width = 18;
      } else {
        let maxLen = headerLabel(key).length || 10;
        ws.getColumn(idx + 1).eachCell({ includeEmpty: false }, (cell) => {
          const val = cell.value?.toString() ?? "";
          if (val.length > maxLen) maxLen = val.length;
        });
        col.width = Math.min(Math.max(maxLen + 4, 12), 45);
      }
    });
  } else {
    const emptyRow = ws.addRow(["Seçilen filtrelere ait kayıt bulunamadı."]);
    emptyRow.getCell(1).font = { italic: true, color: { argb: "FF94A3B8" } };
  }

  if (result.summaries.length > 0) {
    ws.addRow([""]);
    const summaryHeader = ws.addRow(["ÖZET", ""]);
    summaryHeader.getCell(1).font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
    summaryHeader.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    summaryHeader.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    
    ws.mergeCells(summaryHeader.number, 1, summaryHeader.number, 2);

    for (const s of result.summaries) {
      const sr = ws.addRow([s.label, s.value]);
      sr.getCell(1).font = { size: 10, color: { argb: "FF475569" }, bold: true };
      sr.getCell(1).border = thinBorder;
      sr.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };

      const vCell = sr.getCell(2);
      vCell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
      vCell.border = thinBorder;
      
      const valStr = String(s.value);
      if (/[₺$€£]|CHF/.test(valStr)) {
        vCell.alignment = { horizontal: "right" };
      } else if (!isNaN(Number(valStr))) {
        vCell.alignment = { horizontal: "right" };
      } else {
        vCell.alignment = { horizontal: "left" };
      }
    }
  }

  {
    const bankAccounts = await reportBankAccounts(result);
    if (bankAccounts.length > 0) {
      ws.addRow([""]);
      ws.addRow([""]);
      
      const bTitle = ws.addRow(["BANKA HESAPLARIMIZ", "", "", ""]);
      bTitle.getCell(1).font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
      bTitle.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF475569" } };
      ws.mergeCells(bTitle.number, 1, bTitle.number, 4);

      const bHeader = ws.addRow(["Banka / Şube", "Hesap Adı", "Hesap No / IBAN", "Para Birimi"]);
      bHeader.height = 20;
      bHeader.eachCell((cell) => {
        cell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
        cell.border = thinBorder;
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });

      for (const acc of bankAccounts) {
        const bRow = ws.addRow([
          [acc.bankName, acc.branchName].filter(Boolean).join(" / "),
          acc.accountName ?? "—",
          acc.iban,
          acc.currency,
        ]);
        bRow.height = 20;
        bRow.eachCell((cell) => {
          cell.font = { size: 10, color: { argb: "FF334155" } };
          cell.border = thinBorder;
          cell.alignment = { vertical: "middle", horizontal: "left" };
        });
      }
    }
  }

  ortalaTumHucreler(ws);

  const headerRowNo = result.rows.length > 0 ? 6 : 0;
  ws.views = [{ showGridLines: false, ...(headerRowNo ? { state: "frozen" as const, ySplit: headerRowNo } : {}) }];

  const logo = loadLogo(company?.logo);
  if (logo) {
    placeExcelLogo(
      wb,
      ws,
      logo,
      [ws.getColumn(1).width ?? 10, ws.getColumn(2).width ?? 10],
      [1, 2, 3, 4].map((n) => ws.getRow(n).height ?? 15),
      8,
      company?.logoScale,
    );
  }

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
