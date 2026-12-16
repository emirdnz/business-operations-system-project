import type { jsPDF } from "jspdf";
import { addLogoFitted, normalizeLogoScale } from "@/lib/logo-fit";
import { companyInitials, companyNameOf } from "@/lib/company-brand";

export type CrmPdfCompanySettings = {
  companyName?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  taxNo?: string | null;
  logo?: string | null;
  logoScale?: number | null;
};

function clean(v?: string | null): string {
  if (v == null) return "";
  const t = String(v).trim();
  if (!t || t === "—" || t === "-" || t === "–") return "";
  return t;
}

function orDash(v?: string | null): string {
  return clean(v) || "-";
}

export function normalizeCrmPdfCompanySettings(
  settings?: CrmPdfCompanySettings | null,
): {
  companyName: string;
  address: string;
  phone: string;
  email: string;
  taxOffice: string;
  taxNo: string;
  logo: string | null;
  logoScale: number;
} {
  return {
    companyName: clean(settings?.companyName),
    address: clean(settings?.address),
    phone: clean(settings?.phone),
    email: clean(settings?.email),
    taxOffice: clean(settings?.taxOffice),
    taxNo: clean(settings?.taxNumber ?? settings?.taxNo),
    logo: settings?.logo ? String(settings.logo) : null,
    logoScale: normalizeLogoScale(settings?.logoScale),
  };
}

export function resolveCrmPdfCompanyName(settings?: CrmPdfCompanySettings | null): string {
  return normalizeCrmPdfCompanySettings(settings).companyName || "—";
}

export function buildCrmPdfHeaderHtml(opts: {
  company: CrmPdfCompanySettings | null | undefined;
  date: string;
  count: number;
}): string {
  const c = normalizeCrmPdfCompanySettings(opts.company);
  const name = companyNameOf(c);
  const address = c.address || "Adres bilgisi bulunamadı.";
  const phone = orDash(c.phone);
  const email = orDash(c.email);
  const taxOffice = orDash(c.taxOffice);
  const taxNo = orDash(c.taxNo);

  return `<div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b;">
  <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
    <div style="display: flex; gap: 16px; align-items: center;">
      <div style="width: 70px; height: 70px; background-color: #000; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: bold; font-size: 10px; text-align: center;">
        ${escapeHtml(companyInitials(name))}
      </div>
      <div>
        <h1 style="font-size: 16px; font-weight: bold; margin: 0 0 6px 0; color: #0f172a;">
          ${escapeHtml(name)}
        </h1>
        <div style="font-size: 10px; color: #475569; line-height: 1.5;">
          ${escapeHtml(address)}<br/>
          Tel: ${escapeHtml(phone)} &nbsp;|&nbsp; E-posta:${escapeHtml(email)}<br/>
          V.Dairesi: ${escapeHtml(taxOffice)} &nbsp;|&nbsp; V.No:${escapeHtml(taxNo)}
        </div>
      </div>
    </div>
    <div style="text-align: right;">
      <h2 style="font-size: 16px; font-weight: bold; margin: 0 0 4px 0; color: #0f172a;">CARİ HESAP RAPORU</h2>
      <div style="font-size: 10px; color: #64748b;">
        Rapor Tarihi: ${escapeHtml(opts.date)}<br/>
        Kayıt Sayısı: ${opts.count}
      </div>
    </div>
  </div>
  <div style="width: 100%; border-bottom: 2px solid #cbd5e1; margin-bottom: 16px;"></div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type DrawHeaderOpts = {
  doc: jsPDF;
  fontName: string;
  companySettings?: CrmPdfCompanySettings | null;
  recordCount: number;
  formatDateTime: (d: Date) => string;
  logoDataUrl?: string | null;
};

export function drawCrmPdfHeader({
  doc,
  fontName,
  companySettings,
  recordCount,
  formatDateTime,
  logoDataUrl,
}: DrawHeaderOpts): number {
  const c = normalizeCrmPdfCompanySettings(companySettings);
  const pageW = doc.internal.pageSize.width;
  const left = 15;
  const right = pageW - 15;
  const dateStr = formatDateTime(new Date());

  const logoX = left;
  const logoY = 10;
  const logoW = 40;
  const logoH = 18;

  let logoDrawn = false;
  if (logoDataUrl && logoDataUrl.startsWith("data:image")) {
    try {
      const format =
        logoDataUrl.includes("image/jpeg") || logoDataUrl.includes("image/jpg") ? "JPEG" : "PNG";
      addLogoFitted(doc, logoDataUrl, format, logoX, logoY, logoW, logoH, "center", c.logoScale);
      logoDrawn = true;
    } catch (e) {
      console.error("CRM PDF logo çizimi başarısız, placeholder kullanılıyor:", e);
    }
  }

  if (!logoDrawn) {
    doc.setFillColor(0, 0, 0);
    doc.rect(logoX, logoY, logoW, logoH, "F");

    doc.setFont(fontName, "bold");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(companyInitials(companyNameOf(c)), logoX + logoW / 2, logoY + logoH / 2 + 1.5, { align: "center" });
  }

  const textX = left + logoW + 5;
  const textMaxW = pageW * 0.52;
  const centerOfText = textX + (textMaxW / 2);

  doc.setFont(fontName, "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const name = companyNameOf(c);
  const nameLines = doc.splitTextToSize(name, textMaxW) as string[];
  let y = 13.5;
  for (const line of nameLines) {
    doc.text(line, centerOfText, y, { align: "center" });
    y += 4.5;
  }
  
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(textX, y - 0.5, textX + textMaxW, y - 0.5);
  y += 3.5;

  doc.setFont(fontName, "normal");
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  const lineH = 4.0;

  const addr = c.address || "Adres bilgisi bulunamadı.";
  const addrLines = doc.splitTextToSize(addr, textMaxW) as string[];
  for (const line of addrLines) {
    doc.text(line, textX, y);
    y += lineH;
  }
  
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(textX, y - 1, textX + textMaxW, y - 1);
  y += 3;

  const col2X = textX + (textMaxW / 2) + 2;
  
  const col1CenterX = textX + (textMaxW / 4) - 1.5;
  const col2CenterX = col2X + (textMaxW / 4) - 1.5;

  doc.text(`Tel: ${orDash(c.phone)}`, col1CenterX, y, { align: "center" });
  doc.text(`Vergi Dairesi: ${orDash(c.taxOffice)}`, col2CenterX, y, { align: "center" });
  y += lineH;
  
  doc.text(`E-posta: ${orDash(c.email)}`, col1CenterX, y, { align: "center" });
  doc.text(`Vergi No: ${orDash(c.taxNo)}`, col2CenterX, y, { align: "center" });
  y += lineH;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(col2X - 3, y - (lineH * 2) - 1, col2X - 3, y - 1);

  const boxX = left - 3;
  const boxY = 6.5;
  const boxW = logoW + textMaxW + 11;
  const boxH = y - boxY - 1;
  
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3); 
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, "S");
  
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(left + logoW + 2, boxY + 2, left + logoW + 2, boxY + boxH - 2);

  doc.setFont(fontName, "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("CARİ HESAP RAPORU", right, 15, { align: "right" });

  doc.setFont(fontName, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Rapor Tarihi: ${dateStr}`, right, 21, { align: "right" });
  doc.text(`Kayıt Sayısı: ${recordCount}`, right, 26.5, { align: "right" });

  const sepY = Math.max(y, logoY + logoH + 2) + 2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(left, sepY, right, sepY);

  return sepY + 4.5;
}
