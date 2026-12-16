import { prisma } from "@/lib/prisma";
import { orderPartyName } from "@/lib/order-party";
import { orderStatus } from "@/lib/constants";
import { getActiveCompanyBankAccounts, buildBankAccountsHtml } from "@/lib/company-bank-accounts";
import { getCompanySettings } from "@/lib/settings-service";
import { esc, fmtDate, buildPrintHtml } from "@/lib/print-kernel";

export async function buildWaybillPrintHtml(
  orderId: string,
  isDemo: boolean,
): Promise<string | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo },
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
      items: true,
    },
  });
  
  if (!order) return null;

  const party = orderPartyName(order);
  const oSt = orderStatus(order.status);
  const companySettings = await getCompanySettings(isDemo);
  const bankAccounts = await getActiveCompanyBankAccounts();
  const bankHtml = buildBankAccountsHtml(bankAccounts, esc);

  const itemsHtml = order.items
    .map(
      (it, idx) =>
        `<tr>
          <td class="num">${idx + 1}</td>
          <td>${esc(it.productCode || "-")}</td>
          <td>${esc(it.description)}</td>
          <td class="num">${it.quantity}</td>
        </tr>`,
    )
    .join("");

  const contentHtml = `
  <h2>Teslim Edilen Ürünler</h2>
  <table>
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Ürün Kodu</th>
        <th>Açıklama</th>
        <th class="num">Adet</th>
      </tr>
    </thead>
    <tbody>${itemsHtml || '<tr><td colspan="4" style="text-align:center;color:#94a3b8">Kayıtlı ürün bulunamadı.</td></tr>'}</tbody>
  </table>

  <h2>Notlar / Açıklama</h2>
  <div class="notes">${esc(order.notes || "")}</div>
  `;

  const metaHtml = `
    <div><div class="label">Müşteri / Alıcı</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">Sipariş No</div><div class="value">${esc(order.orderNo)}</div></div>
    <div><div class="label">Sipariş Durumu</div><div class="value">${esc(oSt.label)}</div></div>
    <div><div class="label">Teslim Tarihi</div><div class="value">${fmtDate(order.deliveredDate || new Date())}</div></div>
    <div><div class="label">Kargo / Nakliye Firması</div><div class="value">${esc((order as any).shippingCompany || "—")}</div></div>
    <div><div class="label">Takip / Belge No</div><div class="value">${esc((order as any).trackingNumber || "—")}</div></div>
    <div><div class="label">Müşteri Anlaşma No</div><div class="value">${esc((order as any).customerAgreementNo || "—")}</div></div>
  `;

  const footerHtml = `
  ${bankHtml}
  <div class="footer">
    <div class="sigbox">Teslim Eden<br/><br/><br/></div>
    <div class="sigbox">Teslim Alan<br/><br/><br/></div>
  </div>
  `;

  return buildPrintHtml({
    title: `Teslimat Fişi - ${order.orderNo}`,
    docTitle: "TESLİMAT FİŞİ",
    docNo: order.orderNo,
    companySettings,
    metaHtml,
    contentHtml,
    footerHtml
  });
}
