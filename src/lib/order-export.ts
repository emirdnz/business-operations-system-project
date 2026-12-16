import { jsPDF } from "jspdf";
import { addLogoFitted } from "@/lib/logo-fit";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { moneyNum, fmtMoney } from "@/lib/money";
import {
  getActiveCompanyBankAccounts,
  buildOrderPaymentBankPdfLines,
  appendBankAccountsToPdf,
} from "@/lib/company-bank-accounts";
import { formatLineNo } from "@/lib/account-code";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import { summarizeDealContacts } from "@/lib/deal-contacts";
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

export async function generateOrderPdf(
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
      attachments: true,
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
  const bankAccounts = await getActiveCompanyBankAccounts();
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
  const nameLines = (doc.splitTextToSize(companyNameOf(companySettings), 136 - nameX) as string[]).slice(0, 2);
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
  const titleText = isPurchase ? "SATIN ALMA SİPARİŞ FORMU" : "SİPARİŞ FORMU";
  doc.text(titleText, 140, 15);

  doc.setFont("Roboto", "normal");
  doc.setFontSize(8);
  doc.text(`sayfa : 1 / 1`, 185, 30);
  
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.2);
  doc.rect(10, 32, 190, 35);
  doc.line(100, 32, 100, 67);
  doc.line(10, 38, 200, 38);

  doc.setFont("Roboto", "bold");
  doc.text(`SÖZLEŞME NO:    SİPARİŞ NO : ${order.orderNo}`, 12, 36);
  doc.text(`SİPARİŞ TARİHİ: ${fmtDate(order.createdAt)}`, 140, 36);

  const yL = 42;
  doc.setFont("Roboto", "bold");
  doc.text("Şirket Adı", 12, yL); doc.text(":", 28, yL);
  doc.text("Adres", 12, yL + 5); doc.text(":", 28, yL + 5);
  doc.text("TEL", 12, yL + 13); doc.text(":", 28, yL + 13);
  doc.text("FAX", 12, yL + 17); doc.text(":", 28, yL + 17);
  doc.text("Vergi dairesi", 12, yL + 21); doc.text(":", 28, yL + 21);
  doc.text("Vergi no.", 12, yL + 25); doc.text(":", 28, yL + 25);

  doc.setFont("Roboto", "normal");
  const cName = doc.splitTextToSize(companyNameOf(companySettings), 68);
  doc.text(cName, 30, yL);
  const cAddr = doc.splitTextToSize(companySettings?.address || "—", 68);
  doc.text(cAddr, 30, yL + 5);
  doc.text(companySettings?.phone || "—", 30, yL + 13);
  doc.text("—", 30, yL + 17);
  doc.text(companySettings?.taxOffice || "—", 30, yL + 21);
  doc.text(companySettings?.taxNumber || "—", 30, yL + 25);

  const party = isPurchase ? order.supplier : order.customer;
  const yR = 42;
  doc.setFont("Roboto", "bold");
  doc.text(isPurchase ? "Satıcı" : "Müşteri", 102, yR); doc.text(":", 116, yR);
  doc.text("İlgili Kişi", 102, yR + 4); doc.text(":", 116, yR + 4);
  doc.text("Adres", 102, yR + 8); doc.text(":", 116, yR + 8);
  doc.text("TEL", 102, yR + 17); doc.text(":", 116, yR + 17);
  doc.text("FAX", 102, yR + 21); doc.text(":", 116, yR + 21);

  doc.setFont("Roboto", "normal");
  const pName = doc.splitTextToSize(party?.companyName || "—", 80);
  doc.text(pName, 118, yR);
  doc.text(contactSummary.primary || "—", 118, yR + 4);
  const pAddr = doc.splitTextToSize(party?.address || "—", 80);
  doc.text(pAddr, 118, yR + 8);
  doc.text(party?.phone || "—", 118, yR + 17);
  doc.text("—", 118, yR + 21);

  const headers = [[
    "KALEM\nNO",
    "TEDARİKÇİ\nKODU",
    "MÜŞTERİ\nKODU",
    "AÇIKLAMA",
    "MİKTAR",
    "BİRİM",
    "BİRİM\nFİYAT",
    "TOPLAM\nFİYAT",
    "TESLİM\nTARİHİ",
  ]];
  const rows = order.items.map((it, idx) => {
    const lineTotal = it.quantity * moneyNum(it.unitPrice);
    const ourCode = it.material?.code || it.productCode || "—";
    const customerCode =
      (it.materialId && customerPartMap.get(it.materialId)) || "—";
    return [
      formatLineNo(it.lineNo, idx),
      ourCode,
      customerCode,
      it.description,
      it.quantity.toString(),
      it.material?.unit || "ADT",
      fmtMoney(it.unitPrice, order.currency).replace(order.currency, "").trim(),
      fmtMoney(lineTotal, order.currency).replace(order.currency, "").trim(),
      fmtDate(order.dueDate),
    ];
  });

  autoTable(doc, {
    startY: 72,
    margin: { left: 10, right: 10 },
    styles: { font: "Roboto", fontSize: 8, cellPadding: 2, lineColor: [0, 0, 0], lineWidth: 0.2 },
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: "bold", halign: "center" },
    bodyStyles: { textColor: [0, 0, 0] },
    columnStyles: {
      0: { halign: "center", cellWidth: 15 },
      1: { halign: "center", cellWidth: 20 },
      2: { halign: "center", cellWidth: 20 },
      3: { halign: "left" },
      4: { halign: "right", cellWidth: 15 },
      5: { halign: "center", cellWidth: 10 },
      6: { halign: "right", cellWidth: 18 },
      7: { halign: "right", cellWidth: 20 },
      8: { halign: "center", cellWidth: 18 },
    },
    head: headers,
    body: rows,
    theme: "grid",
  });

  let currentY = (doc as any).lastAutoTable.finalY;

  const grandTotalExclTax = order.items.reduce((s, it) => s + it.quantity * moneyNum(it.unitPrice), 0);
  doc.rect(10, currentY, 190, 8);
  doc.setFont("Roboto", "bold");
  doc.text("TOPLAM", 140, currentY + 5);
  doc.text(`${fmtMoney(grandTotalExclTax, order.currency)}`, 165, currentY + 5);
  currentY += 13;

  const PAY_X = 62;
  const PAY_W = 136;
  const paymentLines = buildOrderPaymentBankPdfLines(bankAccounts);
  paymentLines.forEach((text, i) => {
    doc.setFont("Roboto", "normal");
    const baseSize = doc.getFontSize();
    let size = baseSize;
    while (size > 6.5 && doc.getTextWidth(text) > PAY_W) {
      size -= 0.25;
      doc.setFontSize(size);
    }
    const lines = doc.splitTextToSize(text, PAY_W) as string[];
    const rowH = Math.max(6, 2.6 + lines.length * 3.4);
    doc.rect(10, currentY, 190, rowH);
    doc.line(60, currentY, 60, currentY + rowH);
    lines.forEach((ln, k) => doc.text(ln, PAY_X, currentY + 4 + k * 3.4));
    doc.setFontSize(baseSize);
    if (i === 0) {
      doc.setFont("Roboto", "bold");
      doc.text("ÖDEME DURUMU", 12, currentY + 4);
      doc.setFont("Roboto", "normal");
    }
    currentY += rowH;
  });

  doc.rect(10, currentY, 190, 6);
  doc.setFont("Roboto", "bold");
  doc.text("TALEP EDİLEN TESLİM SÜRESİ", 12, currentY + 4);
  doc.line(60, currentY, 60, currentY + 6);
  doc.setFont("Roboto", "normal");
  doc.text(fmtDate(order.dueDate), 62, currentY + 4);
  currentY += 6;

  doc.rect(10, currentY, 190, 10);
  doc.setFont("Roboto", "bold");
  doc.text("TESLİM ADRESİ", 12, currentY + 6);
  doc.line(60, currentY, 60, currentY + 10);
  doc.setFont("Roboto", "normal");
  const compAddr = companySettings?.address ? companySettings.address.replace(/\n/g, ' ') : "—";
  doc.text(doc.splitTextToSize(compAddr, 135), 62, currentY + 4);
  currentY += 10;

  doc.rect(10, currentY, 190, 14);
  doc.setFont("Roboto", "bold");
  doc.text("ÖZEL NOTLAR", 105, currentY + 4, { align: "center" });
  doc.setFont("Roboto", "normal");
  if (order.notes) {
    doc.text(doc.splitTextToSize(order.notes, 185), 12, currentY + 8);
  }
  currentY += 14;

  currentY = appendBankAccountsToPdf(doc, bankAccounts, currentY, 250);

  doc.rect(10, currentY, 95, 30);
  doc.rect(105, currentY, 95, 30);
  doc.setFont("Roboto", "bold");
  doc.text("SATIN ALMA ONAYI", 57, currentY + 5, { align: "center" });
  doc.setFont("Roboto", "normal");
  doc.text("İSİM & İMZA", 57, currentY + 10, { align: "center" });

  doc.setFont("Roboto", "bold");
  doc.text("TEDARİKÇİ ONAYI", 152, currentY + 5, { align: "center" });
  doc.setFont("Roboto", "normal");
  doc.text("İSİM & İMZA", 152, currentY + 10, { align: "center" });

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}
