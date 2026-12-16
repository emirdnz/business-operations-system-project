import { prisma } from "@/lib/prisma";
import { orderPartyName } from "@/lib/order-party";
import { qcResult } from "@/lib/constants";
import { getCompanySettings } from "@/lib/settings-service";
import { esc, fmtDate, buildPrintHtml, printCss } from "@/lib/print-kernel";

export async function buildQualityCheckPrintHtml(
  qualityCheckId: string,
  isDemo: boolean,
): Promise<string | null> {
  const qc = await prisma.qualityCheck.findFirst({
    where: { id: qualityCheckId, isDemo },
    include: {
      order: {
        include: {
          customer: { select: { companyName: true } },
          supplier: { select: { companyName: true } },
        },
      },
      orderItem: true,
    },
  });
  
  if (!qc) return null;

  const party = qc.order ? orderPartyName(qc.order as any) : "—";
  const companySettings = await getCompanySettings(isDemo);

  const resultLabel = qcResult(qc.result).label;
  const resultColor = qc.result === "GECTI" ? "#059669" : qc.result === "RED" ? "#e11d48" : "#d97706";

  const metaHtml = `
    <div><div class="label">Müşteri / Cari</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">Sipariş No</div><div class="value">${esc(qc.order?.orderNo || "—")}</div></div>
    
    <div><div class="label">Ürün / Kalem</div><div class="value">${esc((qc as any).orderItem?.description || "—")}</div></div>
    <div><div class="label">Ürün Kodu</div><div class="value">${esc((qc as any).orderItem?.productCode || "—")}</div></div>
    
    <div><div class="label">Kontrol Tarihi</div><div class="value">${fmtDate(qc.date)}</div></div>
    <div><div class="label">Sonuç</div><div class="value result" style="color: ${resultColor}; font-size: 16px;">${esc(resultLabel)}</div></div>

    <div><div class="label">Onaylanan Miktar</div><div class="value">${qc.approvedQty != null ? qc.approvedQty : "—"}</div></div>
    <div><div class="label">Fire Miktarı</div><div class="value">${qc.scrapCount || "0"}</div></div>

    <div><div class="label">Ölçüm Detayı</div><div class="value">${esc(qc.measurement || "—")}</div></div>
    <div><div class="label">Hata / Fire Nedeni</div><div class="value">${esc(qc.defectType || "—")}</div></div>
  `;

  const contentHtml = `
  <h2>Kontrol Eden Personeller</h2>
  <div class="notes" style="font-weight: 600; font-size: 14px;">${esc(qc.inspector || "—")}</div>

  <h2>Ek Notlar</h2>
  <div class="notes" style="background: #f8fafc;">${esc(qc.note || "Not eklenmemiş.")}</div>
  `;

  const footerHtml = `
  <div class="footer">
    <div class="sigbox">Kalite Kontrol Sorumlusu<br/>(İmza)<br/><br/><br/></div>
    <div class="sigbox">Üretim Sorumlusu<br/>(İmza)<br/><br/><br/></div>
  </div>
  `;

  return buildPrintHtml({
    title: `Kalite Kontrol Formu - ${qc.qualityNo}`,
    docTitle: "KALİTE KONTROL FORMU",
    docNo: qc.qualityNo || "",
    companySettings,
    metaHtml,
    contentHtml,
    footerHtml
  });
}

export async function buildOrderQualityChecksPrintHtml(
  orderId: string,
  isDemo: boolean,
): Promise<string | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo },
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
      qualityChecks: {
        include: {
          orderItem: true,
        },
        orderBy: { date: 'asc' },
      },
    },
  });
  
  if (!order || order.qualityChecks.length === 0) return null;

  const party = orderPartyName(order);
  const companySettings = await getCompanySettings(isDemo);

  const rowsHtml = order.qualityChecks.map((qc, idx) => {
    const rLabel = qcResult(qc.result).label;
    const rColor = qc.result === "GECTI" ? "#059669" : qc.result === "RED" ? "#e11d48" : "#d97706";
    const itemDesc = qc.orderItem?.description || "—";
    
    return `<tr>
      <td class="num">${idx + 1}</td>
      <td>${fmtDate(qc.date)}</td>
      <td>${esc(itemDesc)}</td>
      <td style="color: ${rColor}; font-weight: bold;">${esc(rLabel)}</td>
      <td class="num">${qc.scrapCount || "0"}</td>
      <td>${esc(qc.measurement || "—")}</td>
      <td>${esc(qc.defectType || "—")}</td>
      <td>${esc(qc.inspector || "—")}</td>
    </tr>`;
  }).join("");

  const metaHtml = `
    <div><div class="label">Müşteri / Cari</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">Toplam Kontrol Kaydı</div><div class="value">${order.qualityChecks.length}</div></div>
  `;

  const contentHtml = `
  <h2>Kontrol Kayıtları Detayı</h2>
  <table>
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Tarih</th>
        <th>Açıklama / Kalem</th>
        <th>Sonuç</th>
        <th class="num">Fire</th>
        <th>Ölçüm Değerleri</th>
        <th>Hata Nedeni</th>
        <th>Kontrolör</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  `;

  const footerHtml = `
  <div class="footer">
    <div class="sigbox">Kalite Kontrol Sorumlusu<br/>(İmza)<br/><br/><br/></div>
    <div class="sigbox">Üretim Sorumlusu<br/>(İmza)<br/><br/><br/></div>
  </div>
  `;

  return buildPrintHtml({
    title: `Kalite Kontrol Toplu Raporu - ${order.orderNo}`,
    docTitle: "KALİTE KONTROL RAPORU",
    docNo: `Sipariş: ${order.orderNo}`,
    companySettings,
    metaHtml,
    contentHtml,
    footerHtml
  });
}
