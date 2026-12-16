import { prisma } from "@/lib/prisma";
import { fmtMoney } from "@/lib/money";
import { quotePartyName } from "@/lib/quote-party";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";
import { esc, fmtDate, buildPrintHtml, contactBlock, noteTagsHtml } from "@/lib/print-kernel";
import { summarizeDealContacts } from "@/lib/deal-contacts";

export async function buildQuotePrintHtml(
  quoteId: string,
  isDemo: boolean,
): Promise<string | null> {
  const quote = await prisma.quote.findFirst({
    where: { id: quoteId, isDemo },
    include: {
      customer: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      supplier: { select: { companyName: true, email: true, phone: true, paymentTermDays: true } },
      items: true,
      dealContacts: { include: { customerContact: { select: { name: true, title: true } } } },
    },
  });

  if (!quote) return null;

  const contactSummary = summarizeDealContacts(quote.dealContacts);

  const party = quotePartyName(quote);
  const companySettings = await getCompanySettings(isDemo);

  const partyRecord = quote.partyType === "TEDARIKCI" ? quote.supplier : quote.customer;
  const customerPhone = partyRecord?.phone || "";
  const customerEmail = partyRecord?.email || "";

  const paymentDays = quote.paymentTermDays || partyRecord?.paymentTermDays || 0;
  const vadeText = paymentDays > 0 ? `Fatura tarihinden itibaren ${paymentDays} gün` : "BELİRTİLMEMİŞ";

  const itemsHtml = quote.items
    .map(
      (it, idx) => {
        const total = (it.quantity || 0) * (Number(it.unitPrice) || 0);
        return `<tr>
          <td class="num">${it.lineNo || ((idx + 1) * 10)}</td>
          <td>${esc(it.productCode || "-")}</td>
          <td>${esc(it.partyProductCode || "-")}</td>
          <td>${esc(it.description)}${(it as any).platingCost > 0 ? " - kaplama dahil" : ""}</td>
          <td>${esc(it.materialType || "-")}</td>
          <td class="num">${new Intl.NumberFormat("tr-TR").format(it.quantity || 0)}</td>
          <td class="num">${fmtMoney(it.unitPrice, quote.currency)}</td>
          <td class="num" style="font-weight:600;">${fmtMoney(total, quote.currency)}</td>
        </tr>`;
      }
    )
    .join("");

  let cancelInfo = "";
  if (quote.status === "RED" && quote.lostReason) {
    let cancelUser = "Bilinmeyen Kullanıcı";
    let cancelDate = "";
    try {
      const history = (Array.isArray(quote.historyJson) ? quote.historyJson : []) as any[];
      const cancelEvent = history.slice().reverse().find(e => e.action && (e.action.includes("Kaybedildi") || e.action.includes("Red")));
      if (cancelEvent) {
        cancelUser = cancelEvent.userName || cancelUser;
        cancelDate = cancelEvent.date ? fmtDate(new Date(cancelEvent.date)) : "";
      }
    } catch {}

    cancelInfo = `
      <div style="margin-top: ${quote.notes ? '15px' : '0'}; padding: 12px; background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 6px; color: #9f1239;">
        <div style="font-weight: 600; font-size: 13px; margin-bottom: 4px;">Teklif Reddedildi / Kaybedildi</div>
        <div style="font-size: 12px; margin-bottom: 6px;"><strong>Sebep:</strong> ${esc(quote.lostReason)}</div>
        <div style="font-size: 10px; color: #be123c; border-top: 1px solid #ffe4e6; padding-top: 4px; margin-top: 4px;">
          İşlem Yapan: <strong>${esc(cancelUser)}</strong> ${cancelDate ? `— Tarih: ${cancelDate}` : ''}
        </div>
      </div>
    `;
  }

  const printFx =
    quote.currency !== "TRY" && quote.exchangeRate && Number(quote.exchangeRate) > 0
      ? Number(quote.exchangeRate)
      : 1;
  const expenseLines: { label: string; amount: number }[] = [
    { label: "Kargo / Navlun", amount: Number(quote.freightCostTry) },
    { label: "Sigorta", amount: Number(quote.insuranceCostTry) },
    { label: "Gümrük / Beyanname", amount: Number(quote.customsCostTry) },
  ].filter((e) => e.amount > 0);

  const itemsSubtotal = quote.items.reduce(
    (s, it) => s + (it.quantity || 0) * (Number(it.unitPrice) || 0),
    0,
  );
  const expensesInQuoteCurrency = expenseLines.reduce((s, e) => s + e.amount / printFx, 0);

  const expensesHtml = expenseLines.length
    ? `
    <tr>
      <td style="color:#475569;">Ara Toplam (Net)</td>
      <td style="color:#475569;">${fmtMoney(itemsSubtotal, quote.currency)}</td>
    </tr>
    ${expenseLines
      .map(
        (e) => `<tr>
      <td style="color:#475569; font-size:11px;">${esc(e.label)}</td>
      <td style="color:#475569; font-size:11px;">${fmtMoney(e.amount / printFx, quote.currency)}</td>
    </tr>`,
      )
      .join("")}
    <tr>
      <td style="color:#334155; font-weight:600; border-top:1px dashed #cbd5e1;">Masraflı Ara Toplam</td>
      <td style="color:#334155; font-weight:600; border-top:1px dashed #cbd5e1;">${fmtMoney(itemsSubtotal + expensesInQuoteCurrency, quote.currency)}</td>
    </tr>
    `
    : "";

  const contentHtml = `
  <h2>Teklif Kalemleri</h2>
  <table>
    <thead>
      <tr>
        <th class="num">Kalem (Satır)</th>
        <th style="width:120px;">Stok Kodu</th>
        <th style="width:105px;">${quote.partyType === "TEDARIKCI" ? "Tedarikçi Kodu" : "Müşteri Kodu"}</th>
        <th>Ürün / İş Açıklaması</th>
        <th>Malzeme Tipi</th>
        <th class="num qty-col">Adet</th>
        <th class="num">Birim Fiyat</th>
        <th class="num">Toplam</th>
      </tr>
    </thead>
    <tbody>${itemsHtml || '<tr><td colspan="8" style="text-align:center;color:#94a3b8">Kayıtlı ürün bulunamadı.</td></tr>'}</tbody>
  </table>

  <table class="totals-table">
    ${expensesHtml}
    <tr class="grand-total">
      <td>GENEL TOPLAM</td>
      <td>${fmtMoney(quote.totalAmount, quote.currency)}</td>
    </tr>
    ${quote.currency !== "TRY" && quote.exchangeRate ? `
    <tr>
      <td style="color:#64748b; font-size:10px; padding-top:2px;">(Kur: ${Number(quote.exchangeRate).toFixed(4)}) TL Karşılığı</td>
      <td style="color:#64748b; font-size:12px; padding-top:2px;">≈ ${fmtMoney(Number(quote.totalAmount) * Number(quote.exchangeRate), "TRY")}</td>
    </tr>
    ` : ""}
  </table>

  <h2>Notlar / Açıklama</h2>
  <div class="notes">
    ${noteTagsHtml(quote.noteTags)}
    ${quote.notes ? esc(quote.notes).replace(/\n/g, '<br/>') + '<br/><br/>' : ""}
    <strong>Standart Koşullar:</strong><br/>
    • Fiyatlarımıza KDV dahil değildir.<br/>
    • Teslimat detayları karşılıklı olarak görüşülüp anlaşılacaktır.<br/>
    ${cancelInfo}
  </div>
  `;

  const metaHtml = `
    <div><div class="label">Müşteri / Firma</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">İlgili Kişi / İletişim</div><div class="value">${contactBlock(contactSummary.primary, customerPhone, customerEmail)}</div></div>
    ${contactSummary.additional.length > 0 ? `<div><div class="label">Bilgi</div><div class="value">${contactSummary.additional.map(esc).join("<br/>")}</div></div>` : ""}
    <div><div class="label">Oluşturma Tarihi</div><div class="value">${fmtDate(quote.createdAt)}</div></div>
    <div><div class="label">Geçerlilik Tarihi</div><div class="value">${fmtDate(quote.validUntil)}</div></div>
    <div><div class="label">Öngörülen Termin</div><div class="value">${(quote as any).leadTimeDays ? (quote as any).leadTimeDays + ' Gün' : '-'}</div></div>
    <div><div class="label">Vade</div><div class="value">${esc(vadeText)}</div></div>
  `;

  const companyName = companyNameOf(companySettings);
  const approvalLabel = quote.partyType === "TEDARIKCI" ? "Tedarikçi Onayı" : "Müşteri Onayı";

  const footerHtml = `
  <div class="footer">
    <div class="sigbox">${approvalLabel}<br/>
      <span style="font-size:10px;font-weight:600;">${esc(party)}</span><br/><br/><br/>
    </div>
    <div class="sigbox">Teklifi Hazırlayan<br/>
      <span style="font-size:10px;font-weight:600;">${esc(companyName)}</span><br/><br/><br/>
    </div>
  </div>
  `;

  return buildPrintHtml({
    title: `Teklif Formu - ${quote.quoteNo}`,
    docTitle: "TEKLİF FORMU",
    docNo: quote.quoteNo,
    companySettings,
    metaHtml,
    contentHtml,
    footerHtml
  });
}
