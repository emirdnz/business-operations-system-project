"use client";

import { useToast } from "@/components/ToastProvider";
import { FileText, FileSpreadsheet } from "lucide-react";
import { drawCrmPdfHeader, normalizeCrmPdfCompanySettings } from "@/lib/crm-pdf";
import { getCrmExportCompanySettings } from "@/app/modul/crm/actions";
import { resolveLogo } from "@/lib/excel-logo";
import { placeExcelLogoFromDataUrl } from "@/lib/logo-fit";
import { ortalaTumHucreler } from "@/lib/excel-style";

type ExportData = Record<string, any>[];

type CompanySettingsProp = {
  companyName: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  address?: string | null;
  mersisNo?: string | null;
  logo?: string | null;
  logoScale?: number | null;
};

function isBlankSetting(v?: string | null): boolean {
  if (v == null) return true;
  const t = String(v).trim();
  return !t || t === "—";
}

function resolveCompanyHeader(settings?: CompanySettingsProp) {
  const companyName = !isBlankSetting(settings?.companyName)
    ? String(settings!.companyName).trim()
    : "—";
  const address = !isBlankSetting(settings?.address) ? String(settings!.address).trim() : "";
  const phone = !isBlankSetting(settings?.phone) ? String(settings!.phone).trim() : "";
  const email = !isBlankSetting(settings?.email) ? String(settings!.email).trim() : "";
  const taxOffice = !isBlankSetting(settings?.taxOffice) ? String(settings!.taxOffice).trim() : "";
  const taxNumber = !isBlankSetting(settings?.taxNumber) ? String(settings!.taxNumber).trim() : "";
  return { companyName, address, phone, email, taxOffice, taxNumber };
}

export default function CrmExportButtons({
  data,
  type,
  companySettings,
}: {
  data: ExportData;
  type: string;
  companySettings?: CompanySettingsProp;
}) {
  const company = resolveCompanyHeader(companySettings);

  const loadLiveCompanySettings = async () => {
    try {
      const live = await getCrmExportCompanySettings();
      if (live) return normalizeCrmPdfCompanySettings(live);
    } catch {
    }
    return normalizeCrmPdfCompanySettings({
      companyName: company.companyName,
      address: company.address,
      phone: company.phone,
      email: company.email,
      taxOffice: company.taxOffice,
      taxNumber: company.taxNumber,
      logo: companySettings?.logo,
      logoScale: companySettings?.logoScale,
    });
  };

  const { showToast } = useToast();

  const handleExcel = async () => {
    if (!data || data.length === 0) {
      showToast("Dışa aktarılacak kayıt yok.", "warning");
      return;
    }

    const liveCompany = await loadLiveCompanySettings();

    const ExcelJS = await import("exceljs");
    const saveAs = (await import("file-saver")).default;

    const logoData = await resolveLogo(liveCompany.logo ?? companySettings?.logo, false);

    const workbook = new ExcelJS.Workbook();
    const sheetsToCreate: { name: string; filterPartyType: "MUSTERI" | "TEDARIKCI" | null }[] = [];
    if (type === "tum") {
      sheetsToCreate.push({ name: "Müşteriler", filterPartyType: "MUSTERI" });
      sheetsToCreate.push({ name: "Tedarikçiler", filterPartyType: "TEDARIKCI" });
    } else if (type === "tedarikci") {
      sheetsToCreate.push({ name: "Tedarikçiler", filterPartyType: "TEDARIKCI" });
    } else {
      sheetsToCreate.push({ name: "Müşteriler", filterPartyType: "MUSTERI" });
    }

    const formatDateTime = (date: Date): string => {
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };

    const formatCurrency = (val: number): string => {
      return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(val);
    };

    for (const sheetDef of sheetsToCreate) {
      const filtered = sheetDef.filterPartyType
        ? data.filter(item => item.partyType === sheetDef.filterPartyType)
        : data;

      const worksheet = workbook.addWorksheet(sheetDef.name, {
        views: [{ state: "frozen", ySplit: 6, showGridLines: true }]
      });

      worksheet.properties.tabColor = { argb: "FF0D1B2A" };

      worksheet.pageSetup = {
        orientation: "landscape",
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        printTitlesRow: "6:6"
      };

      worksheet.getRow(1).height = 25;
      worksheet.getRow(2).height = 20;
      worksheet.getRow(3).height = 18;
      worksheet.getRow(4).height = 18;
      worksheet.getRow(5).height = 10;

      worksheet.mergeCells("A1:B4");

      worksheet.mergeCells("C1:L1");
      worksheet.getCell("C1").value = `${liveCompany.companyName || "—"} - CARİ HESAP RAPORU`;
      worksheet.getCell("C1").font = { name: "Calibri", size: 14, bold: true, color: { argb: "FF0D1B2A" } };
      worksheet.getCell("C1").alignment = { vertical: "middle", horizontal: "left" };

      worksheet.mergeCells("C2:L2");
      const companyInfoParts = [];
      if (liveCompany.address) companyInfoParts.push(`Adres: ${liveCompany.address}`);
      if (liveCompany.phone) companyInfoParts.push(`Tel: ${liveCompany.phone}`);
      if (liveCompany.email) companyInfoParts.push(`E-posta: ${liveCompany.email}`);
      if (liveCompany.taxOffice || liveCompany.taxNo) {
        companyInfoParts.push(
          [
            liveCompany.taxOffice ? `V.Dairesi: ${liveCompany.taxOffice}` : null,
            liveCompany.taxNo ? `V.No: ${liveCompany.taxNo}` : null,
          ]
            .filter(Boolean)
            .join(" | "),
        );
      }
      worksheet.getCell("C2").value = companyInfoParts.join(" | ");
      worksheet.getCell("C2").font = { name: "Calibri", size: 9, color: { argb: "FF8A9BB0" } };
      worksheet.getCell("C2").alignment = { vertical: "middle", horizontal: "left" };

      worksheet.mergeCells("C3:L3");
      worksheet.getCell("C3").value = `Cari Hesap Raporu — Kapsam: ${sheetDef.name}`;
      worksheet.getCell("C3").font = { name: "Calibri", size: 10, color: { argb: "FF4A5568" } };
      worksheet.getCell("C3").alignment = { vertical: "middle", horizontal: "left" };

      worksheet.mergeCells("C4:L4");
      worksheet.getCell("C4").value = `Rapor Tarihi: ${formatDateTime(new Date())}`;
      worksheet.getCell("C4").font = { name: "Calibri", size: 9, color: { argb: "FF8A9BB0" } };
      worksheet.getCell("C4").alignment = { vertical: "middle", horizontal: "left" };

      const thinBlack = { style: "thin" as const, color: { argb: "FF000000" } };
      const mediumBlack = { style: "medium" as const, color: { argb: "FF000000" } };
      for (let row = 1; row <= 4; row++) {
        for (let col = 1; col <= 12; col++) {
          const cell = worksheet.getRow(row).getCell(col);
          cell.border = {
            top: row === 1 ? mediumBlack : thinBlack,
            bottom: row === 4 ? mediumBlack : thinBlack,
            left: col === 1 ? mediumBlack : thinBlack,
            right: col === 12 ? mediumBlack : thinBlack,
          };
        }
      }

      worksheet.columns = [
        { key: "code", width: 15 },
        { key: "tip", width: 15 },
        { key: "companyName", width: 40 },
        { key: "contactName", width: 25 },
        { key: "phone", width: 20 },
        { key: "email", width: 30 },
        { key: "taxOffice", width: 25 },
        { key: "taxNumber", width: 20 },
        { key: "address", width: 50 },
        { key: "paymentTermDays", width: 15 },
        { key: "balance", width: 20 },
        { key: "status", width: 15 }
      ];

      const headerRow = worksheet.getRow(6);
      headerRow.values = [
        "Cari Kod",
        "Cari Tipi",
        "Firma Adı",
        "Yetkili",
        "Telefon",
        "E-posta",
        "Vergi Dairesi",
        "Vergi Numarası",
        "Açık Adres",
        "Vade",
        "Bakiye (TL)",
        "Durum"
      ];
      headerRow.height = 28;
      headerRow.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      headerRow.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

      const DATA_COL_COUNT = 12;
      const headerFill = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: "FF0D1B2A" },
      };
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

      filtered.forEach((item, index) => {
        const rawStatus = item.status || "—";
        let statusLabel = rawStatus;
        if (rawStatus === "AKTIF") statusLabel = "Aktif";
        else if (rawStatus === "PASIF") statusLabel = "Pasif";
        else if (rawStatus === "POTANSIYEL") statusLabel = "Potansiyel";
        else if (rawStatus === "KAYBEDILMIS") statusLabel = "Kaybedilmiş";

        const openAddress =
          item.billingAddress != null && String(item.billingAddress).length > 0
            ? String(item.billingAddress)
            : "—";

        const row = worksheet.addRow({
          code: item.code || "—",
          tip: item.tip || "—",
          companyName: item.companyName || "—",
          contactName: item.contactName || "—",
          phone: item.phone || "—",
          email: item.email || "—",
          taxOffice: item.taxOffice || "—",
          taxNumber: item.taxNumber || "—",
          address: openAddress,
          paymentTermDays: item.paymentTermLabel || `${Number(item.paymentTermDays) || 0} gün`,
          balance: item.balanceText ?? (Number(item.balance) || 0),
          status: statusLabel
        });
        row.height = 22;

        const isEven = index % 2 === 0;
        const fillArgb = isEven ? "FFFFFFFF" : "FFEEF2F7";
        const zebraFill = {
          type: "pattern" as const,
          pattern: "solid" as const,
          fgColor: { argb: fillArgb },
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

          if (col === 1 || col === 2 || col === 5 || col === 8 || col === 10 || col === 12) {
            cell.alignment = { horizontal: "center", vertical: "middle" };
          } else if (col === 11) {
            cell.alignment = { horizontal: "right", vertical: "middle" };
            cell.numFmt = '#,##0.00 "₺"';
            const val = Number(cell.value) || 0;
            if (val > 0) {
              cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1E8449" } };
            } else if (val < 0) {
              cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF922B21" } };
            } else {
              cell.font = { name: "Calibri", size: 11, color: { argb: "FF4A5568" } };
            }
          } else {
            cell.alignment = { horizontal: "left", vertical: "middle" };
          }
        }

        const statusCell = row.getCell(12);
        if (statusLabel === "Aktif") {
          statusCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFD1FAE5" },
          };
          statusCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF047857" } };
        } else if (statusLabel === "Pasif") {
          statusCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFFE4E6" },
          };
          statusCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFBE123C" } };
        } else if (statusLabel === "Potansiyel") {
          statusCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFEF3C7" },
          };
          statusCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFB45309" } };
        } else if (statusLabel === "Kaybedilmiş") {
          statusCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF1F5F9" },
          };
          statusCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF475569" } };
        }
      });

      worksheet.autoFilter = `A6:L6`;

      const totalRowIndex = 6 + filtered.length + 1;
      const totalRow = worksheet.getRow(totalRowIndex);
      totalRow.height = 24;

      const totalFill = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: "FF1B3A5C" },
      };
      for (let col = 1; col <= 12; col++) {
        totalRow.getCell(col).fill = totalFill;
      }

      totalRow.getCell(3).value = `Toplam Kayıt: ${filtered.length} Adet`;
      totalRow.getCell(3).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      totalRow.getCell(3).alignment = { horizontal: "left", vertical: "middle" };

      totalRow.getCell(10).value = "Toplam Bakiye:";
      totalRow.getCell(10).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      totalRow.getCell(10).alignment = { horizontal: "right", vertical: "middle" };

      const sumFormula = `SUM(K7:K${6 + filtered.length})`;
      const totalBalance = filtered.reduce((acc, item) => acc + (Number(item.balance) || 0), 0);
      totalRow.getCell(11).value = { formula: sumFormula, result: totalBalance, date1904: false };
      totalRow.getCell(11).font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      totalRow.getCell(11).numFmt = '#,##0.00 "₺"';
      totalRow.getCell(11).alignment = { horizontal: "right", vertical: "middle" };

      for (let col = 1; col <= 12; col++) {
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
      worksheet.mergeCells(`A${summaryRowIndex}:L${summaryRowIndex}`);
      const summaryCell = worksheet.getCell(`A${summaryRowIndex}`);

      const activeCount = filtered.filter(item => item.status === "AKTIF").length;
      const passiveCount = filtered.filter(item => item.status === "PASIF").length;
      const potentialCount = filtered.filter(item => item.status === "POTANSIYEL").length;
      const totalBalanceFormatted = formatCurrency(totalBalance);

      summaryCell.value = `RAPOR ÖZETİ   |   Toplam Kayıt: ${filtered.length} Adet   |   Toplam Bakiye: ${totalBalanceFormatted}   |   Aktif: ${activeCount}   |   Pasif: ${passiveCount}${potentialCount > 0 ? `   |   Potansiyel: ${potentialCount}` : ""}`;
      summaryCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0D1B2A" } };
      summaryCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF7F9FC" }
      };
      summaryCell.alignment = { vertical: "middle", horizontal: "center" };

      worksheet.getRow(summaryRowIndex).eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFD5DCE8" } },
          bottom: { style: "thin", color: { argb: "FFD5DCE8" } },
          left: { style: "thin", color: { argb: "FFD5DCE8" } },
          right: { style: "thin", color: { argb: "FFD5DCE8" } }
        };
      });
      worksheet.getRow(summaryRowIndex).height = 25;

      const colWidths = [
        14,
        12,
        43,
        14,
        18,
        35,
        20,
        16,
        32,
        12,
        18,
        14
      ];
      worksheet.columns.forEach((column, i) => {
        column.width = colWidths[i] || 15;
      });
      ortalaTumHucreler(worksheet);

      await placeExcelLogoFromDataUrl(
        workbook,
        worksheet,
        logoData,
        [worksheet.getColumn(1).width ?? 10, worksheet.getColumn(2).width ?? 10],
        [1, 2, 3, 4].map((n) => worksheet.getRow(n).height ?? 15),
        liveCompany.logoScale,
      );
    }

    const buffer = await workbook.xlsx.writeBuffer();

    const dateStr = new Date().toLocaleDateString("tr-TR").replace(/\./g, "");
    const typeLabel = type === "tedarikci" ? "Tedarikci" : (type === "musteri" ? "Musteri" : "Cari");
    const fileName = `${typeLabel}_Listesi_${dateStr}.xlsx`;

    saveAs(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName);
  };

  const handlePdf = async () => {
    if (!data || data.length === 0) {
      showToast("Dışa aktarılacak kayıt yok.", "warning");
      return;
    }

    const liveCompany = await loadLiveCompanySettings();

    const { jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const doc = new jsPDF("landscape");

    let fontName = "helvetica";
    try {
      const getBase64FromUrl = async (url: string): Promise<string> => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const blob = await res.blob();
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = reject;
          reader.onload = () => {
            const base64 = (reader.result as string).split(",")[1];
            resolve(base64);
          };
          reader.readAsDataURL(blob);
        });
      };
      const regularBase64 = await getBase64FromUrl("/fonts/Roboto-Regular.ttf");
      const mediumBase64 = await getBase64FromUrl("/fonts/Roboto-Medium.ttf");

      doc.addFileToVFS("Roboto-Regular.ttf", regularBase64);
      doc.addFileToVFS("Roboto-Medium.ttf", mediumBase64);

      doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
      doc.addFont("Roboto-Medium.ttf", "Roboto", "bold");

      fontName = "Roboto";
    } catch (err) {
      console.error("Roboto font loading error, using helvetica fallback:", err);
    }

    const formatDateTime = (date: Date): string => {
      const pad = (n: number) => n.toString().padStart(2, "0");
      return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };

    const formatCurrency = (val: number): string => {
      return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(val);
    };

    const logoData = await resolveLogo(liveCompany.logo ?? companySettings?.logo, false);

    const startY = drawCrmPdfHeader({
      doc,
      fontName,
      companySettings: {
        companyName: liveCompany.companyName,
        address: liveCompany.address,
        phone: liveCompany.phone,
        email: liveCompany.email,
        taxOffice: liveCompany.taxOffice,
        taxNumber: liveCompany.taxNo,
        taxNo: liveCompany.taxNo,
        logoScale: liveCompany.logoScale,
      },
      recordCount: data.length,
      formatDateTime,
      logoDataUrl: logoData.dataUrl || null,
    });

    const pdfHeaders = [
      "CARI KOD",
      "TIP",
      "FIRMA ADI",
      "YETKILI",
      "İLETİŞİM",
      "V. DAIRESI",
      "V. NO",
      "VADE",
      "BAKIYE",
      "DURUM"
    ];

    const invoiceAddressByRow: string[] = [];
    const pdfRows = data.map((item, rowIdx) => {
      const rawStatus = item.status || "—";
      let statusLabel = rawStatus;
      if (rawStatus === "AKTIF") statusLabel = "Aktif";
      else if (rawStatus === "PASIF") statusLabel = "Pasif";
      else if (rawStatus === "POTANSIYEL") statusLabel = "Potansiyel";
      else if (rawStatus === "KAYBEDILMIS") statusLabel = "Kaybedilmiş";

      const balanceFormatted = item.balanceText ?? formatCurrency(item.balance || 0);
      const tipShort =
        item.partyType === "TEDARIKCI" || item.tip === "Tedarikçi" ? "TED." : "MÜŞ.";

      invoiceAddressByRow[rowIdx] =
        item.billingAddress != null && String(item.billingAddress).length > 0
          ? String(item.billingAddress)
          : "";

      return [
        item.code || "—",
        tipShort,
        item.companyName || "—",
        item.contactName || "—",
        [item.phone, item.email].filter(Boolean).join("\n") || "—",
        item.taxOffice || "—",
        item.taxNumber || "—",
        item.paymentTermLabel || `${item.paymentTermDays || 0} gün`,
        balanceFormatted,
        statusLabel,
      ];
    });

    autoTable(doc, {
      startY: startY,
      head: [pdfHeaders],
      body: pdfRows,
      theme: "grid",
      showHead: "everyPage",
      rowPageBreak: "avoid",
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [248, 250, 252],
        fontStyle: "bold",
        fontSize: 7,
        halign: "center",
        valign: "middle",
        cellPadding: 2.5,
        lineColor: [15, 23, 42],
        lineWidth: 0.4,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [13, 27, 42],
        valign: "middle",
        cellPadding: 2.5,
        lineColor: [148, 163, 184],
        lineWidth: 0.25,
      },
      alternateRowStyles: {
        fillColor: [252, 252, 253],
      },
      columnStyles: {
        0: { cellWidth: 20, halign: "center" },
        1: { cellWidth: 11, halign: "center" },
        2: { cellWidth: 46, halign: "left", valign: "top", cellPadding: { top: 2, right: 2, bottom: 2, left: 2 } },
        3: { cellWidth: 26, halign: "left", overflow: "linebreak" },
        4: { cellWidth: 50, halign: "left", overflow: "linebreak" },
        5: { cellWidth: 22, halign: "left" },
        6: { cellWidth: 19, halign: "center" },
        7: { cellWidth: 28, halign: "center", overflow: "linebreak" },
        8: { cellWidth: 26, halign: "right" },
        9: { cellWidth: 19, halign: "center" },
      },
      margin: { left: 15, right: 15 },
      styles: {
        font: fontName,
        cellPadding: 2.5,
        overflow: "ellipsize",
        lineColor: [226, 232, 240],
        lineWidth: { top: 0, right: 0, left: 0, bottom: 0.2 },
      },
      didParseCell: (hookData) => {
        if (hookData.section === "body" && hookData.column.index === 2) {
          const cell = hookData.cell as any;
          const innerW = 46 - 4;
          const name = String(cell.raw ?? "—");
          const addr = invoiceAddressByRow[hookData.row.index] || "";
          doc.setFont(fontName, "bold");
          doc.setFontSize(7);
          const nameLines = doc.splitTextToSize(name, innerW) as string[];
          doc.setFont(fontName, "normal");
          doc.setFontSize(6);
          const addrLines = addr ? (doc.splitTextToSize(addr, innerW) as string[]) : [];
          doc.setFontSize(7);
          cell._nameLines = nameLines;
          cell._addrLines = addrLines;
          cell.text = [];
          hookData.cell.styles.minCellHeight =
            1.6 + nameLines.length * 3.2 + (addrLines.length ? 0.6 + addrLines.length * 2.7 : 0) + 1.6;
          hookData.cell.styles.valign = "top";
        }
      },
      willDrawCell: (dataCell) => {
        if (dataCell.cell.text[0] === "—") {
          dataCell.cell.styles.textColor = [138, 155, 176];
        }

        if (dataCell.column.index === 8 && dataCell.cell.section === "body") {
          const rawText = dataCell.cell.text[0] || "";
          const isNegative = rawText.includes("-");
          const isZero = rawText === "0,00 ₺" || rawText === "—" || parseFloat(rawText.replace(/[^0-9,-]/g, "").replace(",", ".")) === 0;

          if (isZero) {
            dataCell.cell.styles.textColor = [74, 85, 104];
            dataCell.cell.styles.fontStyle = "normal";
          } else if (isNegative) {
            dataCell.cell.styles.textColor = [146, 43, 33];
            dataCell.cell.styles.fontStyle = "bold";
          } else {
            dataCell.cell.styles.textColor = [30, 132, 73];
            dataCell.cell.styles.fontStyle = "bold";
          }
        }

        if (dataCell.column.index === 9 && dataCell.cell.section === "body") {
          (dataCell.cell as any).rawText = dataCell.cell.text[0];
          dataCell.cell.text = [];
        }
      },
      didDrawCell: (dataCell) => {
        if (dataCell.column.index === 2 && dataCell.cell.section === "body") {
          const pdfDoc = dataCell.doc;
          const nameLines: string[] = (dataCell.cell as any)._nameLines ?? [];
          const addrLines: string[] = (dataCell.cell as any)._addrLines ?? [];
          const x = dataCell.cell.x + 2;
          const firstBase = dataCell.cell.y + 4;
          pdfDoc.setFont(fontName, "bold");
          pdfDoc.setFontSize(7);
          pdfDoc.setTextColor(13, 27, 42);
          nameLines.forEach((line, i) => pdfDoc.text(line, x, firstBase + i * 3.2));
          if (addrLines.length) {
            const addrBase = firstBase + (nameLines.length - 1) * 3.2 + 3.3;
            pdfDoc.setFont(fontName, "normal");
            pdfDoc.setFontSize(6);
            pdfDoc.setTextColor(107, 114, 128);
            addrLines.forEach((line, i) => pdfDoc.text(line, x, addrBase + i * 2.7));
          }
        }

        if (dataCell.column.index === 9 && dataCell.cell.section === "body") {
          const text = (dataCell.cell as any).rawText || "";
          const pdfDoc = dataCell.doc;

          const padX = 2.5;
          const padY = 2.2;
          const x = dataCell.cell.x + padX;
          const y = dataCell.cell.y + padY;
          const w = dataCell.cell.width - padX * 2;
          const h = Math.max(dataCell.cell.height - padY * 2, 5);

          let bgColor = [241, 245, 249];
          let textColor = [71, 85, 105];

          if (text === "Aktif" || text === "AKTIF") {
            bgColor = [209, 250, 229];
            textColor = [4, 120, 87];
          } else if (text === "Pasif" || text === "PASIF") {
            bgColor = [255, 228, 230];
            textColor = [190, 18, 60];
          } else if (text === "Potansiyel" || text === "POTANSIYEL") {
            bgColor = [254, 243, 199];
            textColor = [180, 83, 9];
          } else if (text === "Kaybedilmiş" || text === "KAYBEDILMIS") {
            bgColor = [241, 245, 249];
            textColor = [71, 85, 105];
          }

          pdfDoc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
          pdfDoc.roundedRect(x, y, w, h, 2.5, 2.5, "F");

          pdfDoc.setTextColor(textColor[0], textColor[1], textColor[2]);
          pdfDoc.setFont(pdfDoc.getFont().fontName, "bold");
          pdfDoc.setFontSize(7);
          pdfDoc.text(text, x + w / 2, y + h / 2 + 0.7, { align: "center", baseline: "middle" });
        }
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY || 30;
    const summaryCardHeight = 24;
    const totalBalance = data.reduce((acc, item) => acc + (item.balance || 0), 0);
    const activeCount = data.filter(item => item.status === "AKTIF").length;
    const passiveCount = data.filter(item => item.status === "PASIF").length;
    const potentialCount = data.filter(item => item.status === "POTANSIYEL").length;
    const totalBalanceFormatted = formatCurrency(totalBalance);

    if (finalY + summaryCardHeight + 10 > 200) {
      doc.addPage();
    }
    const summaryY = (finalY + summaryCardHeight + 10 > 200) ? 20 : finalY + 8;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(213, 220, 232);
    doc.setLineWidth(0.5);
    doc.roundedRect(15, summaryY, 267, summaryCardHeight, 2, 2, "FD");

    const colW = 267 / 5;
    const stats = [
      { label: "TOPLAM KAYIT", value: `${data.length} Adet` },
      { label: "TOPLAM BAKİYE", value: totalBalanceFormatted, isCurrency: true },
      { label: "AKTİF CARİ", value: `${activeCount} Adet` },
      { label: "PASİF CARİ", value: `${passiveCount} Adet` },
      { label: "POTANSİYEL CARİ", value: `${potentialCount} Adet` }
    ];

    stats.forEach((stat, idx) => {
      const sx = 15 + (idx * colW) + 12;
      doc.setFont(fontName, "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(138, 155, 176);
      doc.text(stat.label, sx, summaryY + 7);

      doc.setFont(fontName, "bold");
      doc.setFontSize(13);
      if (stat.isCurrency) {
        if (totalBalance === 0) {
          doc.setTextColor(74, 85, 104);
        } else if (totalBalance > 0) {
          doc.setTextColor(30, 132, 73);
        } else {
          doc.setTextColor(146, 43, 33);
        }
      } else {
        doc.setTextColor(13, 27, 42);
      }
      doc.text(stat.value, sx, summaryY + 17);
    });

    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);

      doc.setDrawColor(213, 220, 232);
      doc.setLineWidth(0.5);
      doc.line(15, 200, 282, 200);

      doc.setFont(fontName, "normal");
      doc.setFontSize(8);
      doc.setTextColor(138, 155, 176);

      doc.text(`${liveCompany.companyName || "—"} — Cari Raporu`, 15, 205);
      doc.text(`Sayfa ${i} / ${totalPages}`, 282, 205, { align: "right" });
    }

    const dateStr = new Date().toLocaleDateString("tr-TR").replace(/\./g, "");
    const typeLabel = type === "tedarikci" ? "Tedarikci" : (type === "musteri" ? "Musteri" : "Cari");
    const fileName = `${typeLabel}_Listesi_${dateStr}.pdf`;

    doc.save(fileName);
  };

  return (
    <div className="flex w-full sm:w-auto items-center justify-end gap-2">
      <button
        type="button"
        title="PDF İndir"
        onClick={handlePdf}
        className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-red-500/80 hover:text-red-400 transition-colors dark:border-neutral-800 dark:bg-neutral-900"
      >
        <FileText className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="Excel İndir"
        onClick={handleExcel}
        className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-emerald-500/80 hover:text-emerald-400 transition-colors dark:border-neutral-800 dark:bg-neutral-900"
      >
        <FileSpreadsheet className="h-4 w-4" />
      </button>
    </div>
  );
}
