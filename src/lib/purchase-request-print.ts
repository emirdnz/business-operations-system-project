import { prisma } from "@/lib/prisma";
import { getCompanySettings } from "@/lib/settings-service";
import { esc, fmtDate, buildPrintHtml, contactBlock } from "@/lib/print-kernel";

const fmtMoney = (n: number, cur: string) =>
  `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${cur === "TRY" ? "TL" : cur}`;

export async function buildPurchaseRequestPrintHtml(id: string, isDemo: boolean): Promise<string | null> {
  const request = await prisma.purchaseRequest.findFirst({
    where: { id, isDemo },
    include: { material: true, supplier: true },
  });
  if (!request) return null;

  const companySettings = await getCompanySettings(isDemo);
  const isOrder = request.status !== "Onay Bekliyor";
  const docTitle = isOrder ? "SATIN ALMA SİPARİŞİ" : "SATIN ALMA TALEBİ";
  const formNo = request.requestNo || `SAT-${request.id.slice(-6).toUpperCase()}`;
  const itemName = request.material?.name || request.itemName || "Belirtilmedi";
  const itemCode = request.material?.code || "—";
  const unit = request.material?.unit || "";
  const qty = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 }).format(Number(request.qty));
  const cost = Number(request.cost) || 0;
  const s = request.supplier;

  const metaHtml = `
    <div><div class="label">Tedarikçi</div><div class="value">${s ? esc(s.companyName) : "Tedarikçi seçilmedi"}</div></div>
    <div><div class="label">İlgili Kişi / İletişim</div><div class="value">${s ? contactBlock(s.contactName, s.phone || "", s.email || "") : "—"}</div></div>
    <div><div class="label">Talep Tarihi</div><div class="value">${fmtDate(request.date)}</div></div>
    <div><div class="label">Talep Eden</div><div class="value">${esc(request.department || "—")}</div></div>
    <div><div class="label">Öncelik</div><div class="value">${esc(request.priority || "—")}</div></div>
    <div><div class="label">Durum</div><div class="value">${esc(request.status)}</div></div>
    ${s && (s.taxOffice || s.taxNumber) ? `<div><div class="label">Tedarikçi Vergi</div><div class="value">${esc(s.taxOffice || "—")} V.D. · ${esc(s.taxNumber || "—")}</div></div>` : ""}
    ${s?.address ? `<div><div class="label">Tedarikçi Adresi</div><div class="value">${esc(s.address)}</div></div>` : ""}
  `;

  const contentHtml = `
  <h2>Talep Kalemi</h2>
  <table>
    <thead>
      <tr>
        <th style="width:140px;">Stok Kodu</th>
        <th>Malzeme / Ürün</th>
        <th class="num qty-col">Miktar</th>
        <th class="num">Öngörülen Tutar</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${esc(itemCode)}</td>
        <td>${esc(itemName)}</td>
        <td class="num">${qty} ${esc(unit)}</td>
        <td class="num">${fmtMoney(cost, request.currency)}</td>
      </tr>
    </tbody>
  </table>

  <table class="totals-table">
    <tr class="grand-total">
      <td>ÖNGÖRÜLEN TOPLAM</td>
      <td>${fmtMoney(cost, request.currency)}</td>
    </tr>
  </table>

  ${request.note ? `<h2>Not</h2><div class="notes">${esc(request.note).replace(/\n/g, "<br/>")}</div>` : ""}
  `;

  const footerHtml = `
  <div class="footer">
    <div class="sigbox">Talep Eden<br/><br/><br/></div>
    <div class="sigbox">Satın Alma / Onay<br/><br/><br/></div>
    <div class="sigbox">Teslim Alan<br/><br/><br/></div>
  </div>
  `;

  return buildPrintHtml({
    title: `${isOrder ? "Satın Alma Siparişi" : "Satın Alma Talebi"} - ${formNo}`,
    docTitle,
    docNo: formNo,
    companySettings,
    metaHtml,
    contentHtml,
    footerHtml,
  });
}
