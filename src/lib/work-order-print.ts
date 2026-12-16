import { prisma } from "@/lib/prisma";
import { orderPartyName } from "@/lib/order-party";
import { workOrderStatus, orderStatus, stepStatus } from "@/lib/constants";
import { esc, fmtDate, wrapPrintDocument } from "@/lib/print-kernel";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";

const printCss = `
  .wo-page { page-break-after: always; padding-bottom: 8px; }
  .wo-page:last-child { page-break-after: auto; }
  .doc-title .sub { display: block; margin-top: 3px; font-size: 11px; color: #64748b; }
  td.step { font-weight: 600; }
  td.sign { width: 90px; height: 38px; }
  th.sign { width: 90px; }
  td.mono { font-family: ui-monospace, monospace; font-weight: 700; white-space: nowrap; color: #0369a1; }
  .attachments { margin-top: 16px; display: flex; flex-wrap: wrap; gap: 16px; }
  .attachment-item { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; max-width: 45%; }
  .attachment-item img { max-width: 100%; height: auto; display: block; border-radius: 4px; }
  .attachment-item.file { background: #f8fafc; padding: 12px; font-size: 12px; font-weight: 600; }
  @media print {
    .attachments { page-break-inside: avoid; }
    .wo-page { page-break-after: always; }
    .wo-page:last-child { page-break-after: auto; }
    @page { size: A4; margin: 12mm; }
  }
`;

type WoPrintModel = Awaited<ReturnType<typeof loadWorkOrderForPrint>>;

async function loadWorkOrderForPrint(id: string, isDemo: boolean) {
  return prisma.workOrder.findFirst({
    where: { id, order: { isDemo } },
    include: {
      bom: { select: { code: true, productName: true } },
      order: {
        include: {
          customer: { select: { companyName: true } },
          supplier: { select: { companyName: true } },
          items: true,
          attachments: true,
        },
      },
      steps: {
        orderBy: { sequence: "asc" },
        include: {
          machine: { select: { name: true, model: true, code: true } },
          employee: { select: { fullName: true } },
        },
      },
    },
  });
}

function renderWorkOrderPageHtml(wo: NonNullable<WoPrintModel>, printedAt: string, opts?: { showAttachments?: boolean }, companySettings?: any): string {
  const party = orderPartyName(wo.order);
  const woSt = workOrderStatus(wo.status);
  const oSt = orderStatus(wo.order.status);
  const showAttachments = opts?.showAttachments !== false;
  const brandName = companyNameOf(companySettings);
  const brandAddress = companySettings?.address || "";

  const product = wo.bom ? `${wo.bom.code} — ${wo.bom.productName}` : "—";
  const woRows = `<tr>
    <td class="mono">${esc(wo.workOrderNo)}</td>
    <td>${esc(product)}</td>
    <td>${esc(woSt.label)}</td>
    <td>${esc(wo.notes ?? "")}</td>
    <td class="sign"></td>
  </tr>`;

  const stepsHtml = wo.steps
    .map((s) => {
      const machine = s.machine ? `${s.machine.name} ${s.machine.model ?? ""}`.trim() : "";
      const st = stepStatus(s.status);
      return `<tr>
        <td class="num">${s.sequence}</td>
        <td class="step">${esc(s.name)}</td>
        <td>${esc(machine)}</td>
        <td>${esc(s.employee?.fullName ?? "")}</td>
        <td class="num">${s.estimatedMinutes ?? ""}</td>
        <td class="status">${esc(st.label)}</td>
        <td class="sign"></td>
        <td class="sign"></td>
      </tr>`;
    })
    .join("");

  const attachmentsHtml =
    (showAttachments &&
      wo.order.attachments
        ?.map((att) => {
          if (att.mimeType?.startsWith("image/")) {
            return `<div class="attachment-item"><img src="${esc(att.filePath)}" alt="${esc(att.fileName)}" /></div>`;
          }
          return `<div class="attachment-item file"><a href="${esc(att.filePath)}" target="_blank">Ekli Belge: ${esc(att.fileName)}</a></div>`;
        })
        .join("")) ||
    "";

  const bomLine = wo.bom
    ? `<div><div class="label">Ürün (BOM)</div><div class="value">${esc(wo.bom.code)} — ${esc(wo.bom.productName)}</div></div>`
    : "";

  return `<div class="wo-page">
  <header>
    <div style="flex:1">
      <div class="brand">${esc(brandName)}<small>İş Yönetim Sistemi</small></div>
      <div style="font-size: 11px; color: #475569; margin-top: 4px; max-width: 280px; line-height: 1.3;">${esc(brandAddress)}</div>
    </div>
    <div class="doc-title">
      <h1>İŞ EMRİ</h1>
      <span class="no">${esc(wo.workOrderNo)}</span>
      <span class="sub">Sipariş: ${esc(wo.order.orderNo)}</span>
    </div>
  </header>

  <div class="meta">
    <div><div class="label">Müşteri / Taraf</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">Sipariş No</div><div class="value">${esc(wo.order.orderNo)}</div></div>
    ${bomLine}
    <div><div class="label">İş Emri Durumu</div><div class="value">${esc(woSt.label)}</div></div>
    <div><div class="label">Sipariş Durumu</div><div class="value">${esc(oSt.label)}</div></div>
    <div><div class="label">Oluşturma</div><div class="value">${fmtDate(wo.createdAt)}</div></div>
    <div><div class="label">Termin</div><div class="value">${fmtDate(wo.order.dueDate)}</div></div>
  </div>

  <h2>İş Emri</h2>
  <table>
    <thead>
      <tr>
        <th>İş Emri No</th>
        <th>Ürün (BOM)</th>
        <th>Durum</th>
        <th>Not</th>
        <th class="sign">Kontrol</th>
      </tr>
    </thead>
    <tbody>${woRows}</tbody>
  </table>

  <h2>Üretim Adımları (Routing)</h2>
  <table>
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Adım</th>
        <th>Makine</th>
        <th>Operatör</th>
        <th class="num">Tah. dk</th>
        <th>Durum</th>
        <th class="sign">Başl./Bitiş</th>
        <th class="sign">İmza</th>
      </tr>
    </thead>
    <tbody>${stepsHtml || '<tr><td colspan="8" style="text-align:center;color:#94a3b8">Adım tanımlı değil.</td></tr>'}</tbody>
  </table>

  <div style="margin-top: 12px; font-size: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px;">
    <div style="margin-bottom: 6px;"><strong>Atanan Makine:</strong> ${esc(wo.steps[0]?.machine?.name || '-')}</div>
    <div><strong>Operatör:</strong> ${esc(wo.steps[0]?.employee?.fullName || '-')}</div>
  </div>

  <h2>Notlar / Açıklama</h2>
  <div class="notes">${esc(wo.notes)}</div>

  ${
    attachmentsHtml
      ? `<h2>Teknik Çizim / Ekler</h2><div class="attachments">${attachmentsHtml}</div>`
      : ""
  }

  <div class="footer">
    <div class="sigbox">Üretim Sorumlusu</div>
    <div class="sigbox">Kalite Kontrol</div>
    <div class="sigbox">Teslim Alan</div>
  </div>
  <div class="printed">Yazdırma: ${esc(printedAt)}</div>
</div>`;
}

export async function buildWorkOrderPrintHtml(
  id: string,
  isDemo: boolean,
): Promise<string | null> {
  const wo = await loadWorkOrderForPrint(id, isDemo);
  if (!wo) return null;

  const companySettings = await getCompanySettings(isDemo);

  const printedAt = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());

  return wrapPrintDocument(
    `İş Emri ${wo.workOrderNo}`,
    renderWorkOrderPageHtml(wo, printedAt, { showAttachments: true }, companySettings),
    printCss
  );
}

export async function buildOrderWorkOrdersPrintHtml(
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
  const brandName = companyNameOf(await getCompanySettings(isDemo));

  const workOrders = await prisma.workOrder.findMany({
    where: { orderId, order: { isDemo } },
    orderBy: { workOrderNo: "asc" },
    include: {
      bom: { select: { code: true, productName: true } },
      steps: {
        orderBy: { sequence: "asc" },
        include: {
          machine: { select: { name: true, model: true, code: true } },
          employee: { select: { fullName: true } },
        },
      },
    },
  });

  if (workOrders.length === 0) return null;

  const printedAt = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());

  const party = orderPartyName(order);
  const oSt = orderStatus(order.status);

  const itemsHtml = order.items
    .map(
      (it) =>
        `<tr><td>${esc(it.productCode ? `${it.productCode} — ${it.description}` : it.description)}</td><td class="num">${it.quantity}</td></tr>`,
    )
    .join("");

  const woRows = workOrders
    .map((wo) => {
      const woSt = workOrderStatus(wo.status);
      const product = wo.bom
        ? `${wo.bom.code} — ${wo.bom.productName}`
        : "—";
      return `<tr>
        <td class="mono">${esc(wo.workOrderNo)}</td>
        <td>${esc(product)}</td>
        <td>${esc(woSt.label)}</td>
        <td>${esc(wo.notes ?? "")}</td>
        <td class="sign"></td>
      </tr>`;
    })
    .join("");

  const routeRows = workOrders
    .flatMap((wo) =>
      wo.steps.length === 0
        ? [
            `<tr>
              <td class="mono">${esc(wo.workOrderNo)}</td>
              <td class="num">—</td>
              <td colspan="5" style="color:#94a3b8">Adım tanımlı değil</td>
              <td class="sign"></td>
            </tr>`,
          ]
        : wo.steps.map((s) => {
            const machine = s.machine
              ? `${s.machine.name} ${s.machine.model ?? ""}`.trim()
              : "";
            const st = stepStatus(s.status);
            return `<tr>
              <td class="mono">${esc(wo.workOrderNo)}</td>
              <td class="num">${s.sequence}</td>
              <td class="step">${esc(s.name)}</td>
              <td>${esc(machine)}</td>
              <td>${esc(s.employee?.fullName ?? "")}</td>
              <td class="num">${s.estimatedMinutes ?? ""}</td>
              <td>${esc(st.label)}</td>
              <td class="sign"></td>
            </tr>`;
          }),
    )
    .join("");

  const bulkCss = `
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", system-ui, sans-serif; color: #111; margin: 0; padding: 20px 24px; font-size: 12px; }
  .toolbar { display: flex; gap: 8px; justify-content: flex-end; margin-bottom: 12px; }
  .toolbar button { cursor: pointer; border: none; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; }
  .btn-print { background: #0284c7; color: #fff; }
  .btn-close { background: #e2e8f0; color: #334155; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; }
  .brand { font-size: 16px; font-weight: 800; letter-spacing: -0.3px; }
  .brand small { display: block; font-size: 10px; font-weight: 500; color: #64748b; letter-spacing: 1px; text-transform: uppercase; }
  .doc-title { text-align: right; }
  .doc-title h1 { margin: 0; font-size: 16px; letter-spacing: 1.2px; }
  .doc-title .no { display: block; margin-top: 3px; font-family: ui-monospace, monospace; font-size: 14px; color: #0284c7; font-weight: 700; }
  .doc-title .sub { display: block; margin-top: 2px; font-size: 10px; color: #64748b; }
  .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 16px; margin: 12px 0 10px; }
  .meta div { padding: 5px 0; border-bottom: 1px dashed #cbd5e1; }
  .meta .label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.8px; color: #94a3b8; }
  .meta .value { font-size: 12px; font-weight: 600; margin-top: 2px; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #475569; margin: 12px 0 5px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-size: 9px; text-transform: uppercase; letter-spacing: 0.4px; color: #475569; }
  td { font-size: 11px; }
  td.num, th.num { text-align: center; width: 36px; }
  td.mono { font-family: ui-monospace, monospace; font-weight: 700; white-space: nowrap; color: #0369a1; }
  td.step { font-weight: 600; }
  td.sign, th.sign { width: 64px; min-height: 28px; }
  .footer { margin-top: 20px; display: flex; justify-content: space-between; gap: 28px; }
  .footer .sigbox { flex: 1; border-top: 1px solid #475569; padding-top: 5px; font-size: 10px; color: #64748b; text-align: center; }
  .printed { margin-top: 8px; font-size: 9px; color: #94a3b8; text-align: right; }
  @media print {
    .toolbar { display: none !important; }
    body { padding: 0; }
    @page { size: A4; margin: 10mm; }
  }
`;

  const body = `
  <header>
    <div class="brand">${esc(brandName)}<small>İş Yönetim Sistemi</small></div>
    <div class="doc-title">
      <h1>İŞ EMİRLERİ LİSTESİ</h1>
      <span class="no">${esc(order.orderNo)}</span>
      <span class="sub">${workOrders.length} iş emri · tek sayfa</span>
    </div>
  </header>

  <div class="meta">
    <div><div class="label">Müşteri / Taraf</div><div class="value">${esc(party)}</div></div>
    <div><div class="label">Sipariş Durumu</div><div class="value">${esc(oSt.label)}</div></div>
    <div><div class="label">Sipariş Tarihi</div><div class="value">${fmtDate(order.createdAt)}</div></div>
    <div><div class="label">Termin</div><div class="value">${fmtDate(order.dueDate)}</div></div>
  </div>

  ${
    itemsHtml
      ? `<h2>Sipariş Kalemleri</h2>
  <table>
    <thead><tr><th>Açıklama</th><th class="num">Adet</th></tr></thead>
    <tbody>${itemsHtml}</tbody>
  </table>`
      : ""
  }

  <h2>İş Emirleri</h2>
  <table>
    <thead>
      <tr>
        <th>İş Emri No</th>
        <th>Ürün (BOM)</th>
        <th>Durum</th>
        <th>Not</th>
        <th class="sign">Kontrol</th>
      </tr>
    </thead>
    <tbody>${woRows}</tbody>
  </table>

  <h2>Üretim Adımları (Rota)</h2>
  <table>
    <thead>
      <tr>
        <th>İş Emri</th>
        <th class="num">#</th>
        <th>Adım</th>
        <th>Makine</th>
        <th>Operatör</th>
        <th class="num">Dk</th>
        <th>Durum</th>
        <th class="sign">İmza</th>
      </tr>
    </thead>
    <tbody>${routeRows}</tbody>
  </table>

  <div class="footer">
    <div class="sigbox">Üretim Sorumlusu</div>
    <div class="sigbox">Kalite Kontrol</div>
    <div class="sigbox">Teslim Alan</div>
  </div>
  <div class="printed">Yazdırma: ${esc(printedAt)}</div>`;

  return wrapPrintDocument(
    `İş Emirleri — ${order.orderNo}`,
    body,
    bulkCss
  );
}
