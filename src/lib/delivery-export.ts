import { jsPDF } from "jspdf";
import { addLogoFitted } from "@/lib/logo-fit";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { formatLineNo } from "@/lib/account-code";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import { summarizeDealContacts } from "@/lib/deal-contacts";
import {
  EXPENSE_FIELDS,
  readExpenseAmounts,
  sumExpenses,
  type ExpenseFieldKey,
} from "@/lib/export-expenses";
import fs from "fs";
import path from "path";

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

function fmtDate(d: Date | null | undefined) {
  if (!d) return "—";
  return d.toLocaleDateString("tr-TR");
}

export async function generateDeliveryPdf(
  orderId: string,
  scope: { isDemo: boolean },
): Promise<Uint8Array> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo: scope.isDemo, deletedAt: null },
    include: {
      customer: { select: { id: true, companyName: true, code: true, taxOffice: true, taxNumber: true, address: true, email: true, phone: true } },
      supplier: { select: { companyName: true, code: true, taxOffice: true, taxNumber: true, address: true, email: true, phone: true } },
      items: {
        include: { material: { select: { id: true, code: true, unit: true } } },
        orderBy: [{ lineNo: "asc" }, { id: "asc" }],
      },
      dealContacts: { include: { customerContact: { select: { name: true, title: true } } } },
    },
  });
  if (!order) throw new Error("Sipariş bulunamadı.");

  const contactSummary = summarizeDealContacts(order.dealContacts);

  const customerPartMap = new Map<string, string>();
  if (order.customerId) {
    const materialIds = order.items.map((it) => it.materialId).filter(Boolean) as string[];
    if (materialIds.length > 0) {
      const parts = await prisma.customerPart.findMany({
        where: { customerId: order.customerId, materialId: { in: materialIds } },
        select: { materialId: true, customerPartCode: true },
      });
      for (const p of parts) customerPartMap.set(p.materialId, p.customerPartCode);
    }
  }

  const doc = new jsPDF({
    orientation: "portrait",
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
  doc.setFont("Roboto", "normal");

  const companySettings = await getCompanySettings(scope.isDemo);
  let currentLogoBase64 = "";
  let logoType = "PNG";
  
  if (companySettings?.logo) {
    const match = companySettings.logo.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
    if (match) {
      logoType = match[1].toUpperCase() === "JPG" ? "JPEG" : match[1].toUpperCase();
      currentLogoBase64 = match[2];
    }
  }

  if (currentLogoBase64) {
    addLogoFitted(doc, currentLogoBase64, logoType, 10, 8, 45, 14, "left", companySettings?.logoScale);
  }

  const nameX = currentLogoBase64 ? 58 : 10;
  doc.setFont("Roboto", "bold");
  doc.setFontSize(11);
  doc.setTextColor(0, 51, 153);
  const nameLines = (doc.splitTextToSize(companyNameOf(companySettings), 116 - nameX) as string[]).slice(0, 2);
  doc.text(nameLines, nameX, nameLines.length > 1 ? 13 : 16);
  doc.setFont("Roboto", "normal");
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  
  doc.setDrawColor(0, 51, 153);
  doc.setLineWidth(0.5);
  doc.line(10, 23, 200, 23);

  doc.setFont("Roboto", "bold");
  doc.setFontSize(14);
  const isPurchase = order.partyType === "TEDARIKCI";
  const titleText = isPurchase ? "İADE / SEVK İRSALİYESİ" : "SEVK İRSALİYESİ / TESLİMAT FİŞİ";
  doc.text(titleText, 120, 15);

  doc.setFont("Roboto", "normal");
  doc.setFontSize(8);
  doc.text(`sayfa : 1 / 1`, 185, 30);
  
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.2);
  doc.rect(10, 32, 190, 35);
  doc.line(100, 32, 100, 67);
  doc.line(10, 38, 200, 38);

  doc.setFont("Roboto", "bold");
  const deliveredDate = order.deliveredDate || new Date();
  doc.text(`SİPARİŞ NO : ${order.orderNo}`, 12, 36);
  doc.text(`SEVK TARİHİ: ${fmtDate(deliveredDate)}`, 140, 36);

  const yL = 42;
  doc.setFont("Roboto", "bold");
  doc.text("Gönderen", 12, yL); doc.text(":", 28, yL);
  doc.text("Adres", 12, yL + 5); doc.text(":", 28, yL + 5);
  doc.text("TEL", 12, yL + 13); doc.text(":", 28, yL + 13);
  doc.text("Vergi dairesi", 12, yL + 17); doc.text(":", 28, yL + 17);
  doc.text("Vergi no.", 12, yL + 21); doc.text(":", 28, yL + 21);

  doc.setFont("Roboto", "normal");
  const cName = doc.splitTextToSize(companyNameOf(companySettings), 68);
  doc.text(cName, 30, yL);
  const cAddr = doc.splitTextToSize(companySettings?.address || "—", 68);
  doc.text(cAddr, 30, yL + 5);
  doc.text(companySettings?.phone || "—", 30, yL + 13);
  doc.text(companySettings?.taxOffice || "—", 30, yL + 17);
  doc.text(companySettings?.taxNumber || "—", 30, yL + 21);

  const party = isPurchase ? order.supplier : order.customer;
  const yR = 42;
  doc.setFont("Roboto", "bold");
  doc.text("Alıcı", 102, yR); doc.text(":", 116, yR);
  doc.text("İlgili Kişi", 102, yR + 4); doc.text(":", 116, yR + 4);
  doc.text("Adres", 102, yR + 8); doc.text(":", 116, yR + 8);
  doc.text("TEL", 102, yR + 17); doc.text(":", 116, yR + 17);

  doc.setFont("Roboto", "normal");
  const pName = doc.splitTextToSize(party?.companyName || "—", 80);
  doc.text(pName, 118, yR);
  doc.text(contactSummary.primary || "—", 118, yR + 4);
  const pAddr = doc.splitTextToSize(party?.address || "—", 80);
  doc.text(pAddr, 118, yR + 8);
  doc.text(party?.phone || "—", 118, yR + 17);

  const headers = [["KALEM\nNO", "TEDARİKÇİ\nKODU", "MÜŞTERİ\nKODU", "AÇIKLAMA", "MİKTAR", "BİRİM"]];
  const rows = order.items.map((it, idx) => {
    const ourCode = it.material?.code || it.productCode || "—";
    const customerCode =
      (it.materialId && customerPartMap.get(it.materialId)) || "—";
    return [
      formatLineNo(it.lineNo, idx),
      ourCode,
      customerCode,
      it.description,
      String(it.quantity),
      it.material?.unit || "ADT",
    ];
  });

  autoTable(doc, {
    startY: 72,
    margin: { left: 10, right: 10 },
    styles: { font: "Roboto", fontSize: 9, cellPadding: 3, lineColor: [0, 0, 0], lineWidth: 0.2 },
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: "bold", halign: "center" },
    bodyStyles: { textColor: [0, 0, 0] },
    columnStyles: {
      0: { halign: "center", cellWidth: 18 },
      1: { halign: "center", cellWidth: 28 },
      2: { halign: "center", cellWidth: 28 },
      3: { halign: "left" },
      4: { halign: "right", cellWidth: 22 },
      5: { halign: "center", cellWidth: 16 },
    },
    head: headers,
    body: rows,
    theme: "grid",
  });

  let currentY = (doc as any).lastAutoTable.finalY + 10;

  const shipCompany = order.shippingCompany || "Belirtilmemiş";
  const trackingNumber = order.trackingNumber || "—";
  const agreementNo = order.customerAgreementNo || "—";

  doc.rect(10, currentY, 190, 20);
  doc.setFont("Roboto", "bold");
  doc.text("KARGO & TESLİMAT BİLGİLERİ", 12, currentY + 5);
  doc.setFont("Roboto", "normal");
  doc.text(`Kargo Firması: ${shipCompany}`, 12, currentY + 10);
  doc.text(`Takip Numarası: ${trackingNumber}`, 12, currentY + 15);
  doc.text(`Müşteri Anlaşma No: ${agreementNo}`, 120, currentY + 10);

  currentY += 25;

  doc.rect(10, currentY, 95, 30);
  doc.rect(105, currentY, 95, 30);
  doc.setFont("Roboto", "bold");
  doc.text("TESLİM EDEN", 57, currentY + 5, { align: "center" });
  doc.setFont("Roboto", "normal");
  doc.text("İSİM & İMZA", 57, currentY + 10, { align: "center" });

  doc.setFont("Roboto", "bold");
  doc.text("TESLİM ALAN", 152, currentY + 5, { align: "center" });
  doc.setFont("Roboto", "normal");
  doc.text("İSİM & İMZA", 152, currentY + 10, { align: "center" });

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

export async function generateDeliveryNotePdf(
  deliveryNoteId: string,
  scope: { isDemo: boolean },
): Promise<Uint8Array> {
  const note = await prisma.deliveryNote.findFirst({
    where: { id: deliveryNoteId, isDemo: scope.isDemo, deletedAt: null },
    include: {
      items: {
        include: { orderItem: { select: { materialId: true, lineNo: true, productCode: true } } },
        orderBy: [{ lineNo: "asc" }, { id: "asc" }],
      },
      order: {
        include: {
          customer: {
            select: { id: true, companyName: true, code: true, taxOffice: true, taxNumber: true, address: true, email: true, phone: true },
          },
          supplier: {
            select: { companyName: true, code: true, taxOffice: true, taxNumber: true, address: true, email: true, phone: true },
          },
          items: true,
          dealContacts: { include: { customerContact: { select: { name: true, title: true } } } },
        },
      },
    },
  });
  if (!note) throw new Error("Teslimat fişi bulunamadı.");

  const order = note.order;
  const contactSummary = summarizeDealContacts(order.dealContacts);
  const customerPartMap = new Map<string, string>();
  if (order.customerId) {
    const materialIds = note.items
      .map((it) => it.orderItem?.materialId)
      .filter(Boolean) as string[];
    if (materialIds.length > 0) {
      const parts = await prisma.customerPart.findMany({
        where: { customerId: order.customerId, materialId: { in: materialIds } },
        select: { materialId: true, customerPartCode: true },
      });
      for (const p of parts) customerPartMap.set(p.materialId, p.customerPartCode);
    }
  }
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  if (regularBase64) {
    doc.addFileToVFS("Roboto-Regular.ttf", regularBase64);
    doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  }
  if (mediumBase64) {
    doc.addFileToVFS("Roboto-Medium.ttf", mediumBase64);
    doc.addFont("Roboto-Medium.ttf", "Roboto", "bold");
  }
  doc.setFont("Roboto", "normal");

  const companySettings = await getCompanySettings(scope.isDemo);
  let currentLogoBase64 = "";
  let logoType = "PNG";
  if (companySettings?.logo) {
    const match = companySettings.logo.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
    if (match) {
      logoType = match[1].toUpperCase() === "JPG" ? "JPEG" : match[1].toUpperCase();
      currentLogoBase64 = match[2];
    }
  }

  if (currentLogoBase64) {
    addLogoFitted(doc, currentLogoBase64, logoType, 10, 10, 60, 24, "left", companySettings?.logoScale);
  } else {
    doc.setFont("Roboto", "bold");
    doc.setFontSize(16);
    doc.setTextColor(0, 51, 153);
    doc.text((doc.splitTextToSize(companyNameOf(companySettings), 105) as string[]).slice(0, 2), 10, 18);
  }

  doc.setDrawColor(0, 51, 153);
  doc.setLineWidth(0.5);
  doc.line(10, 36, 200, 36);

  doc.setFont("Roboto", "bold");
  doc.setFontSize(14);
  doc.setTextColor(0, 51, 153);
  const isPurchase = order.partyType === "TEDARIKCI";
  const titleText = isPurchase ? "İADE / SEVK İRSALİYESİ" : "SEVK İRSALİYESİ / TESLİMAT FİŞİ";
  doc.text(titleText, 120, 26);

  doc.setFont("Roboto", "normal");
  doc.setFontSize(8);
  doc.text(`sayfa : 1 / 1`, 185, 43);
  
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.2);
  doc.rect(10, 45, 190, 40);
  doc.line(100, 45, 100, 85);
  doc.line(10, 51, 200, 51);

  doc.setFont("Roboto", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(`İRSALİYE NO : ${note.deliveryNo}`, 12, 49);
  doc.text(`SEVK TARİHİ: ${fmtDate(note.deliveredAt)}`, 140, 49);
  doc.text(`SİPARİŞ NO : ${order.orderNo}`, 12, 82);

  const yL = 55;
  doc.setFont("Roboto", "bold");
  doc.text("Gönderen", 12, yL); doc.text(":", 32, yL);
  doc.text("Adres", 12, yL + 5); doc.text(":", 32, yL + 5);
  doc.text("TEL", 12, yL + 13); doc.text(":", 32, yL + 13);
  doc.text("Vergi D.", 12, yL + 17); doc.text(":", 32, yL + 17);
  doc.text("Vergi No", 12, yL + 21); doc.text(":", 32, yL + 21);

  doc.setFont("Roboto", "normal");
  const cName = doc.splitTextToSize(companyNameOf(companySettings), 64);
  doc.text(cName, 34, yL);
  const cAddr = doc.splitTextToSize(companySettings?.address || "—", 64);
  doc.text(cAddr, 34, yL + 5);
  doc.text(companySettings?.phone || "—", 34, yL + 13);
  doc.text(companySettings?.taxOffice || "—", 34, yL + 17);
  doc.text(companySettings?.taxNumber || "—", 34, yL + 21);

  const party = isPurchase ? order.supplier : order.customer;
  const yR = 55;
  doc.setFont("Roboto", "bold");
  doc.text("Alıcı", 102, yR); doc.text(":", 118, yR);
  doc.text("İlgili Kişi", 102, yR + 4); doc.text(":", 118, yR + 4);
  doc.text("Adres", 102, yR + 8); doc.text(":", 118, yR + 8);
  doc.text("TEL", 102, yR + 17); doc.text(":", 118, yR + 17);

  doc.setFont("Roboto", "normal");
  const pName = doc.splitTextToSize(party?.companyName || "—", 78);
  doc.text(pName, 120, yR);
  doc.text(note.recipientName || contactSummary.primary || "—", 120, yR + 4);
  const addr = note.deliveryAddress || party?.address || "—";
  doc.text(doc.splitTextToSize(addr, 78), 120, yR + 8);
  doc.text(party?.phone || "—", 120, yR + 17);

  const headers = [["KALEM\nNO", "TEDARİKÇİ\nKODU", "MÜŞTERİ\nKODU", "AÇIKLAMA", "MİKTAR", "BİRİM"]];
  const rows = note.items.map((it, idx) => {
    const ourCode = it.productCode || it.orderItem?.productCode || "—";
    const mid = it.orderItem?.materialId;
    const customerCode = (mid && customerPartMap.get(mid)) || "—";
    return [
      formatLineNo(it.lineNo ?? it.orderItem?.lineNo, idx),
      ourCode,
      customerCode,
      it.description,
      String(it.quantityDelivered),
      it.unit || "ADT",
    ];
  });

  autoTable(doc, {
    startY: 90,
    margin: { left: 10, right: 10 },
    styles: { font: "Roboto", fontSize: 9, cellPadding: 3, lineColor: [0, 0, 0], lineWidth: 0.2 },
    headStyles: { fillColor: [0, 51, 153], textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
    bodyStyles: { textColor: [0, 0, 0] },
    columnStyles: {
      0: { halign: "center", cellWidth: 18 },
      1: { halign: "center", cellWidth: 28 },
      2: { halign: "center", cellWidth: 28 },
      3: {halign: "left" },
      4: {halign: "right", cellWidth: 22 },
      5: {halign: "center", cellWidth: 16 },
    },
    head: headers,
    body: rows,
    theme: "grid",
  });

  let currentY = (doc as any).lastAutoTable.finalY + 10;

  const noteExpenses = readExpenseAmounts(note as Partial<Record<ExpenseFieldKey, unknown>>);
  const noteExpenseTotal = sumExpenses(noteExpenses);
  const logisticsBoxHeight = noteExpenseTotal > 0 ? 26 : 20;

  doc.rect(10, currentY, 190, logisticsBoxHeight);
  doc.setFont("Roboto", "bold");
  doc.text("LOJİSTİK & KARGO BİLGİLERİ", 12, currentY + 5);
  doc.setFont("Roboto", "normal");
  doc.text(`Araç: ${note.vehiclePlate || "—"}  ·  Şoför: ${note.driverName || "—"}  ·  Tel: ${note.driverPhone || "—"}`, 12, currentY + 11);
  doc.text(`Kargo: ${note.shippingCompany || "—"}  ·  Takip: ${note.trackingNumber || "—"}  ·  Müşteri Anlaşma: ${note.customerAgreementNo || "—"}`, 12, currentY + 17);
  if (noteExpenseTotal > 0) {
    const parts = EXPENSE_FIELDS.filter((f) => noteExpenses[f.key] > 0).map(
      (f) => `${f.label}: ${noteExpenses[f.key].toLocaleString("tr-TR")} TL`,
    );
    doc.text(`Sevkiyat Masrafı — ${parts.join("  ·  ")}`, 12, currentY + 23);
  }

  currentY += logisticsBoxHeight + 5;

  doc.rect(10, currentY, 95, 30);
  doc.rect(105, currentY, 95, 30);
  doc.setFont("Roboto", "bold");
  doc.text("TESLİM EDEN", 57, currentY + 5, { align: "center" });
  doc.setFont("Roboto", "normal");
  doc.text("İSİM & İMZA", 57, currentY + 10, { align: "center" });

  doc.setFont("Roboto", "bold");
  doc.text("TESLİM ALAN", 152, currentY + 5, { align: "center" });
  doc.setFont("Roboto", "normal");
  doc.text("İSİM & İMZA", 152, currentY + 10, { align: "center" });

  if (note.notes) {
    doc.setFont("Roboto", "normal");
    doc.setFontSize(8);
    doc.text(`Notlar: ${note.notes}`, 10, currentY + 40);
  }

  return new Uint8Array(doc.output("arraybuffer"));
}
