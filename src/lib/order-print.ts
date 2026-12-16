import { prisma } from "@/lib/prisma";
import { orderPartyName } from "@/lib/order-party";
import { orderStatus } from "@/lib/constants";
import { moneyNum } from "@/lib/money";

const amt = (n: number) =>
  new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(moneyNum(n));
import { getActiveCompanyBankAccounts, buildBankAccountsHtml } from "@/lib/company-bank-accounts";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import { esc, fmtDate, buildPrintHtml, contactBlock, noteTagsHtml } from "@/lib/print-kernel";
import { summarizeDealContacts } from "@/lib/deal-contacts";

export async function buildOrderPrintHtml(
  orderId: string,
  isDemo: boolean,
): Promise<string | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo },
    include: {
      customer: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      supplier: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      items: true,
      quote: { select: { exchangeRate: true, paymentTermDays: true } },
      dealContacts: { include: { customerContact: { select: { name: true, title: true } } } },
    },
  });

  if (!order) return null;

  const contactSummary = summarizeDealContacts(order.dealContacts);

  const party = orderPartyName(order);
  const oSt = orderStatus(order.status);
  const companySettings = await getCompanySettings(isDemo);
  const bankAccounts = await getActiveCompanyBankAccounts();
  const bankHtml = buildBankAccountsHtml(bankAccounts, esc);
  
  const partyRecord = order.partyType === "TEDARIKCI" ? order.supplier : order.customer;
  const customerPhone = partyRecord?.phone || "";
  const customerEmail = partyRecord?.email || "";
  const paymentDays = order.quote?.paymentTermDays || partyRecord?.paymentTermDays || 0;
  const vadeText = paymentDays > 0 ? `Fatura tarihinden itibaren ${paymentDays} gün` : "BELİRTİLMEMİŞ";

  const itemsHtml = order.items
    .map(
      (it, idx) => {
        const total = (it.quantity || 0) * (Number(it.unitPrice) || 0);
        return `<tr>
          <td class="num">${it.lineNo || ((idx + 1) * 10)}</td>
          <td>${esc(it.productCode || "-")}</td>
          <td>${esc(it.partyProductCode || "-")}</td>
          <td>${esc(it.description)}</td>
          <td>${esc(it.materialType || "-")}</td>
          <td class="num">${new Intl.NumberFormat("tr-TR").format(it.quantity || 0)}</td>
          <td class="num">${amt(Number(it.unitPrice))} ${order.currency}</td>
          <td class="num" style="font-weight:600;">${amt(total)} ${order.currency}</td>
        </tr>`;
      }
    )
    .join("");

  let cancelInfo = "";
  if (order.status === "IPTAL" && order.cancellationReason) {
    let cancelUser = "Bilinmeyen Kullanıcı";
    let cancelDate = "";
    try {
      const history = (Array.isArray(order.historyJson) ? order.historyJson : []) as any[];
      const cancelEvent = history.slice().reverse().find(e => e.action && e.action.includes("İptal Edildi"));
      if (cancelEvent) {
        cancelUser = cancelEvent.userName || cancelUser;
        cancelDate = cancelEvent.date ? fmtDate(new Date(cancelEvent.date)) : "";
      }
    } catch {}

    cancelInfo = `
      <div style="margin-top: ${order.notes ? '15px' : '0'}; padding: 12px; background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 6px; color: #9f1239;">
        <div style="font-weight: 600; font-size: 13px; margin-bottom: 4px;">Sipariş İptal Edildi</div>
        <div style="font-size: 12px; margin-bottom: 6px;"><strong>Sebep:</strong> ${esc(order.cancellationReason)}</div>
        <div style="font-size: 10px; color: #be123c; border-top: 1px solid #ffe4e6; padding-top: 4px; margin-top: 4px;">
          İptal Eden: <strong>${esc(cancelUser)}</strong> ${cancelDate ? `— Tarih: ${cancelDate}` : ''}
        </div>
      </div>
    `;
  }

  const orderFx =
    order.currency !== "TRY" && order.quote?.exchangeRate && Number(order.quote.exchangeRate) > 0
      ? Number(order.quote.exchangeRate)
      : 1;
  const orderExpenseLines: { label: string; amount: number }[] = [
    { label: "Kargo / Navlun", amount: Number(order.freightCostTry) },
    { label: "Sigorta", amount: Number(order.insuranceCostTry) },
    { label: "Gümrük / Beyanname", amount: Number(order.customsCostTry) },
  ].filter((e) => e.amount > 0);

  const orderItemsSubtotal = order.items.reduce(
    (s, it) => s + (it.quantity || 0) * (Number(it.unitPrice) || 0),
    0,
  );

  const orderExpensesHtml = orderExpenseLines.length
    ? `
    <tr>
      <td style="color:#475569;">Ara Toplam (Net)</td>
      <td style="color:#475569;">${amt(orderItemsSubtotal)} ${esc(order.currency)}</td>
    </tr>
    ${orderExpenseLines
      .map(
        (e) => `<tr>
      <td style="color:#475569; font-size:11px;">${esc(e.label)}</td>
      <td style="color:#475569; font-size:11px;">${amt(e.amount / orderFx)} ${esc(order.currency)}</td>
    </tr>`,
      )
      .join("")}
    `
    : "";

  const contentHtml = `
  <h2>Sipariş Kalemleri</h2>
  <table>
    <thead>
      <tr>
        <th class="num">Kalem (Satır)</th>
        <th>Stok Kodu</th>
        <th>${order.partyType === "TEDARIKCI" ? "Tedarikçi Kodu" : "Müşteri Kodu"}</th>
        <th>Ürün / İş Açıklaması</th>
        <th>Malzeme Tipi</th>
        <th class="num">Adet</th>
        <th class="num">Birim Fiyat</th>
        <th class="num">Toplam</th>
      </tr>
    </thead>
    <tbody>${itemsHtml || '<tr><td colspan="8" style="text-align:center;color:#94a3b8">Kayıtlı ürün bulunamadı.</td></tr>'}</tbody>
  </table>

  <table class="totals-table">
    ${orderExpensesHtml}
    <tr class="grand-total">
      <td>GENEL TOPLAM (KDV HARİÇ)</td>
      <td>${amt(Number(order.totalAmount))} ${esc(order.currency)}</td>
    </tr>
    ${order.currency !== "TRY" && order.quote?.exchangeRate ? `
    <tr>
      <td style="color:#64748b; font-size:10px; padding-top:2px;">(Kur: ${Number(order.quote.exchangeRate).toFixed(4)}) TL Karşılığı</td>
      <td style="color:#64748b; font-size:12px; padding-top:2px;">≈ ${amt(Number(order.totalAmount) * Number(order.quote.exchangeRate))} TL</td>
    </tr>
    ` : ""}
  </table>

  <h2>Notlar / Açıklama</h2>
  <div class="notes">
    ${noteTagsHtml(order.noteTags)}
    ${order.notes ? esc(order.notes).replace(/\n/g, '<br/>') + '<br/><br/>' : ""}
    <strong>Standart Koşullar:</strong><br/>
    • Fiyatlarımıza KDV dahil değildir.<br/>
    • Teslimat detayları karşılıklı olarak görüşülüp anlaşılacaktır.<br/>
    ${cancelInfo}
  </div>
  `;

  const metaHtml = `
    <div><div class="label">Müşteri / Tedarikçi</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">İlgili Kişi / İletişim</div><div class="value">${contactBlock(contactSummary.primary, customerPhone, customerEmail)}</div></div>
    ${contactSummary.additional.length > 0 ? `<div><div class="label">Bilgi</div><div class="value">${contactSummary.additional.map(esc).join("<br/>")}</div></div>` : ""}
    <div><div class="label">Sipariş Durumu</div><div class="value">${esc(oSt.label)}</div></div>
    <div><div class="label">Oluşturma Tarihi</div><div class="value">${fmtDate(order.createdAt)}</div></div>
    <div><div class="label">Termin Tarihi</div><div class="value">${fmtDate(order.dueDate)}</div></div>
    <div><div class="label">Vade</div><div class="value">${esc(vadeText)}</div></div>
  `;

  const companyName = companyNameOf(companySettings);

  const footerHtml = `
  ${bankHtml}
  <div class="footer">
    <div class="sigbox">Sipariş Veren / Onaylayan<br/>
      <span style="font-size:10px;font-weight:600;">${esc(party)}</span><br/><br/><br/>
    </div>
    <div class="sigbox">İşleme Alan / Onaylayan<br/>
      <span style="font-size:10px;font-weight:600;">${esc(companyName)}</span><br/><br/><br/>
    </div>
  </div>
  `;

  return buildPrintHtml({
    title: `Sipariş Formu - ${order.orderNo}`,
    docTitle: "SİPARİŞ FORMU",
    docNo: order.orderNo,
    companySettings,
    metaHtml,
    contentHtml,
    footerHtml
  });
}
