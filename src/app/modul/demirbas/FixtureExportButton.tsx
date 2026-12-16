"use client";

import { useToast } from "@/components/ToastProvider";
import { FileSpreadsheet } from "lucide-react";
import { resolveLogo } from "@/lib/excel-logo";
import { normalizeLogoScale, placeExcelLogoFromDataUrl } from "@/lib/logo-fit";
import { ortalaTumHucreler } from "@/lib/excel-style";

type ExportRow = {
  code: string;
  name: string;
  category: string;
  brandModel: string;
  serialNo: string;
  manufactureYear: string;
  location: string;
  responsible: string;
  ownership: string;
  purchaseDate: string;
  purchasePrice: number;
  depreciationRate: number | null;
  maintenancePeriod: string;
  status: string;
};

type CompanySettingsProp = {
  companyName: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  address?: string | null;
  logo?: string | null;
  logoScale?: number | null;
} | null;

function isBlank(v?: string | null): boolean {
  if (v == null) return true;
  const t = String(v).trim();
  return !t || t === "—";
}

const STATUS_FILL: Record<string, { fg: string; font: string }> = {
  Aktif: { fg: "FFD1FAE5", font: "FF047857" },
  Arızalı: { fg: "FFFEF3C7", font: "FFB45309" },
  Hurda: { fg: "FFFFE4E6", font: "FFBE123C" },
  Satıldı: { fg: "FFF1F5F9", font: "FF475569" },
};

export default function FixtureExportButton({
  data,
  companySettings,
}: {
  data: ExportRow[];
  companySettings: CompanySettingsProp;
}) {
  const { showToast } = useToast();
  const handleExcel = async () => {
    if (!data || data.length === 0) {
      showToast("Dışa aktarılacak kayıt yok.", "warning");
      return;
    }

    const companyName = !isBlank(companySettings?.companyName) ? String(companySettings!.companyName).trim() : "—";
    const address = !isBlank(companySettings?.address) ? String(companySettings!.address).trim() : "";
    const phone = !isBlank(companySettings?.phone) ? String(companySettings!.phone).trim() : "";
    const email = !isBlank(companySettings?.email) ? String(companySettings!.email).trim() : "";
    const taxOffice = !isBlank(companySettings?.taxOffice) ? String(companySettings!.taxOffice).trim() : "";
    const taxNumber = !isBlank(companySettings?.taxNumber) ? String(companySettings!.taxNumber).trim() : "";

    const ExcelJS = await import("exceljs");
    const saveAs = (await import("file-saver")).default;
    const logoData = await resolveLogo(companySettings?.logo, false);

    const formatDateTime = (date: Date): string => {
      const pad = (n: number) => n.toString().padStart(2, "0");
      return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };
    const formatCurrency = (val: number): string =>
      new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(val);
    const formatDate = (iso: string): string =>
      iso ? new Intl.DateTimeFormat("tr-TR").format(new Date(iso)) : "—";

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Demirbaş Envanteri", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: true }],
    });
    worksheet.properties.tabColor = { argb: "FF0D1B2A" };
    worksheet.pageSetup = {
      orientation: "landscape",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: "6:6",
    };

    worksheet.getRow(1).height = 25;
    worksheet.getRow(2).height = 20;
    worksheet.getRow(3).height = 18;
    worksheet.getRow(4).height = 18;
    worksheet.getRow(5).height = 10;

    worksheet.mergeCells("A1:B4");

    worksheet.mergeCells("C1:N1");
    worksheet.getCell("C1").value = `${companyName} - DEMİRBAŞ ENVANTER RAPORU`;
    worksheet.getCell("C1").font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF0D1B2A" } };
    worksheet.getCell("C1").alignment = { vertical: "middle", horizontal: "left" };

    worksheet.mergeCells("C2:N2");
    const infoParts: string[] = [];
    if (address) infoParts.push(`Adres: ${address}`);
    if (phone) infoParts.push(`Tel: ${phone}`);
    if (email) infoParts.push(`E-posta: ${email}`);
    if (taxOffice || taxNumber) {
      infoParts.push(
        [taxOffice ? `V.Dairesi: ${taxOffice}` : null, taxNumber ? `V.No: ${taxNumber}` : null]
          .filter(Boolean)
          .join(" | "),
      );
    }
    worksheet.getCell("C2").value = infoParts.join(" | ");
    worksheet.getCell("C2").font = { name: "Calibri", size: 9, color: { argb: "FF8A9BB0" } };
    worksheet.getCell("C2").alignment = { vertical: "middle", horizontal: "left" };

    worksheet.mergeCells("C3:N3");
    worksheet.getCell("C3").value = `Demirbaş & Varlık Envanteri — Kayıtlı Ekipman Listesi`;
    worksheet.getCell("C3").font = { name: "Calibri", size: 10, color: { argb: "FF4A5568" } };
    worksheet.getCell("C3").alignment = { vertical: "middle", horizontal: "left" };

    worksheet.mergeCells("C4:N4");
    worksheet.getCell("C4").value = `Rapor Tarihi: ${formatDateTime(new Date())}`;
    worksheet.getCell("C4").font = { name: "Calibri", size: 9, color: { argb: "FF8A9BB0" } };
    worksheet.getCell("C4").alignment = { vertical: "middle", horizontal: "left" };

    const thinBlack = { style: "thin" as const, color: { argb: "FF000000" } };
    const mediumBlack = { style: "medium" as const, color: { argb: "FF000000" } };
    for (let row = 1; row <= 4; row++) {
      for (let col = 1; col <= 14; col++) {
        const cell = worksheet.getRow(row).getCell(col);
        cell.border = {
          top: row === 1 ? mediumBlack : thinBlack,
          bottom: row === 4 ? mediumBlack : thinBlack,
          left: col === 1 ? mediumBlack : thinBlack,
          right: col === 14 ? mediumBlack : thinBlack,
        };
      }
    }

    worksheet.columns = [
      { key: "code", width: 16 },
      { key: "name", width: 30 },
      { key: "category", width: 20 },
      { key: "brandModel", width: 20 },
      { key: "serialNo", width: 18 },
      { key: "manufactureYear", width: 12 },
      { key: "location", width: 18 },
      { key: "responsible", width: 18 },
      { key: "ownership", width: 12 },
      { key: "purchaseDate", width: 14 },
      { key: "purchasePrice", width: 18 },
      { key: "depreciationRate", width: 12 },
      { key: "maintenancePeriod", width: 14 },
      { key: "status", width: 12 },
    ];

    const headerRow = worksheet.getRow(6);
    headerRow.values = [
      "Varlık Kodu",
      "Ekipman Adı",
      "Kategori",
      "Marka / Model",
      "Seri / Lisans No",
      "Üretim Yılı",
      "Lokasyon",
      "Sorumlu Personel",
      "Mülkiyet",
      "Edinim Tarihi",
      "Birim Maliyet (TRY)",
      "Amortisman (%)",
      "Bakım Periyodu",
      "Durum",
    ];
    headerRow.height = 28;
    headerRow.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

    const DATA_COL_COUNT = 14;
    const headerFill = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF0D1B2A" } };
    for (let col = 1; col <= DATA_COL_COUNT; col++) {
      const cell = headerRow.getCell(col);
      cell.fill = headerFill;
      cell.border = {
        top: { style: "thin", color: { argb: "FFFFFFFF" } },
        bottom: { style: "thin", color: { argb: "FFFFFFFF" } },
        left: { style: "thin", color: { argb: "FFFFFFFF" } },
        right: { style: "thin", color: { argb: "FFFFFFFF" } },
      };
    }

    data.forEach((item, index) => {
      const row = worksheet.addRow({
        code: item.code || "—",
        name: item.name || "—",
        category: item.category || "—",
        brandModel: item.brandModel || "—",
        serialNo: item.serialNo || "—",
        manufactureYear: item.manufactureYear || "—",
        location: item.location || "—",
        responsible: item.responsible || "—",
        ownership: item.ownership || "—",
        purchaseDate: formatDate(item.purchaseDate),
        purchasePrice: item.purchasePrice || 0,
        depreciationRate: item.depreciationRate ?? "—",
        maintenancePeriod: item.maintenancePeriod || "—",
        status: item.status || "—",
      });
      row.height = 22;

      const isEven = index % 2 === 0;
      const zebraFill = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: isEven ? "FFFFFFFF" : "FFEEF2F7" },
      };
      for (let col = 1; col <= DATA_COL_COUNT; col++) {
        const cell = row.getCell(col);
        cell.fill = zebraFill;
        cell.border = {
          top: { style: "thin", color: { argb: "FFD5DCE8" } },
          left: { style: "thin", color: { argb: "FFD5DCE8" } },
          bottom: { style: "thin", color: { argb: "FFD5DCE8" } },
          right: { style: "thin", color: { argb: "FFD5DCE8" } },
        };
        cell.font = { name: "Calibri", size: 11, color: { argb: "FF0D1B2A" } };
        if (cell.value === "—") {
          cell.font = { name: "Calibri", size: 11, color: { argb: "FF8A9BB0" } };
        }

        if (col === 1 || col === 3 || col === 6 || col === 9 || col === 10 || col === 12 || col === 14) {
          cell.alignment = { horizontal: "center", vertical: "middle" };
        } else if (col === 11) {
          cell.alignment = { horizontal: "right", vertical: "middle" };
          cell.numFmt = '#,##0.00 "₺"';
          cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1E8449" } };
        } else {
          cell.alignment = { horizontal: "left", vertical: "middle" };
        }
      }

      const statusCell = row.getCell(14);
      const statusStyle = STATUS_FILL[item.status];
      if (statusStyle) {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: statusStyle.fg } };
        statusCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: statusStyle.font } };
      }
    });

    worksheet.autoFilter = `A6:N6`;

    const totalRowIndex = 6 + data.length + 1;
    const totalRow = worksheet.getRow(totalRowIndex);
    totalRow.height = 24;
    const totalFill = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF1B3A5C" } };
    for (let col = 1; col <= DATA_COL_COUNT; col++) totalRow.getCell(col).fill = totalFill;

    totalRow.getCell(2).value = `Toplam Kayıt: ${data.length} Adet`;
    totalRow.getCell(2).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    totalRow.getCell(2).alignment = { horizontal: "left", vertical: "middle" };

    totalRow.getCell(10).value = "Toplam Maliyet:";
    totalRow.getCell(10).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    totalRow.getCell(10).alignment = { horizontal: "right", vertical: "middle" };

    const totalCost = data.reduce((acc, item) => acc + (Number(item.purchasePrice) || 0), 0);
    const sumFormula = `SUM(K7:K${6 + data.length})`;
    totalRow.getCell(11).value = { formula: sumFormula, result: totalCost, date1904: false };
    totalRow.getCell(11).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    totalRow.getCell(11).numFmt = '#,##0.00 "₺"';
    totalRow.getCell(11).alignment = { horizontal: "right", vertical: "middle" };

    for (let col = 1; col <= DATA_COL_COUNT; col++) {
      const cell = totalRow.getCell(col);
      if (!cell.font || cell.font.color?.argb !== "FFFFFFFF") {
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      }
      cell.border = {
        top: { style: "thin", color: { argb: "FFFFFFFF" } },
        bottom: { style: "double", color: { argb: "FFFFFFFF" } },
      };
    }

    const summaryRowIndex = totalRowIndex + 2;
    worksheet.mergeCells(`A${summaryRowIndex}:N${summaryRowIndex}`);
    const summaryCell = worksheet.getCell(`A${summaryRowIndex}`);
    const activeCount = data.filter((i) => i.status === "Aktif").length;
    const faultyCount = data.filter((i) => i.status === "Arızalı").length;
    const scrapCount = data.filter((i) => i.status === "Hurda").length;
    summaryCell.value = `RAPOR ÖZETİ   |   Toplam Kayıt: ${data.length} Adet   |   Toplam Maliyet: ${formatCurrency(totalCost)}   |   Aktif: ${activeCount}   |   Arızalı: ${faultyCount}${scrapCount > 0 ? `   |   Hurda: ${scrapCount}` : ""}`;
    summaryCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0D1B2A" } };
    summaryCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F9FC" } };
    summaryCell.alignment = { vertical: "middle", horizontal: "center" };
    worksheet.getRow(summaryRowIndex).eachCell((cell) => {
      cell.border = {
        top: { style: "thin", color: { argb: "FFD5DCE8" } },
        bottom: { style: "thin", color: { argb: "FFD5DCE8" } },
        left: { style: "thin", color: { argb: "FFD5DCE8" } },
        right: { style: "thin", color: { argb: "FFD5DCE8" } },
      };
    });
    worksheet.getRow(summaryRowIndex).height = 25;

    ortalaTumHucreler(worksheet);

    await placeExcelLogoFromDataUrl(
      workbook,
      worksheet,
      logoData,
      [worksheet.getColumn(1).width ?? 10, worksheet.getColumn(2).width ?? 10],
      [1, 2, 3, 4].map((n) => worksheet.getRow(n).height ?? 15),
      normalizeLogoScale(companySettings?.logoScale),
    );

    const buffer = await workbook.xlsx.writeBuffer();
    const dateStr = new Date().toLocaleDateString("tr-TR").replace(/\./g, "");
    saveAs(
      new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `Demirbas_Envanteri_${dateStr}.xlsx`,
    );
  };

  return (
    <button
      onClick={handleExcel}
      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-400 dark:hover:bg-emerald-950/40 transition"
      title="Excel'e Aktar"
    >
      <FileSpreadsheet className="h-3.5 w-3.5" />
      Excel&apos;e Aktar
    </button>
  );
}
