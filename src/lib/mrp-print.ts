import { prisma } from "@/lib/prisma";
import { getCompanySettings } from "@/lib/settings-service";
import { esc, fmtDate, wrapPrintDocument } from "@/lib/print-kernel";
import { companyInitials, companyNameOf } from "@/lib/company-brand";

function fmtQty(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return n % 1 === 0 ? String(n) : n.toFixed(2);
}

function unitConsumption(quantityPer: number, outputQty: number): number {
  if (!outputQty || outputQty <= 0) return quantityPer;
  return quantityPer / outputQty;
}

const sharedCss = `
  h3.product-title { font-size: 13px; margin: 14px 0 6px; color: #0f172a; font-weight: 700; }
  h3.product-title span { font-weight: 500; color: #64748b; font-size: 12px; }
  td { font-size: 12.5px; }
  .total-col { background: #f8fafc; color: #0369a1; font-weight: 700; }
  .stock-ok { color: #15803d; }
  .stock-low { color: #b91c1c; font-weight: 700; }
  .used-in { font-size: 11px; color: #64748b; margin-top: 2px; }
  .bom-page { page-break-after: always; padding-bottom: 16px; }
  .bom-page:last-child { page-break-after: auto; }
  @media print {
    body { padding: 10mm 12mm; }
  }
`;

function generateBomPageHtml(bom: any, companySettings: any, printedAt: string): string {
  const isLinked = !!bom.order;
  const produceQty = Number(bom.outputQty) || 0;

  const itemsHtml = bom.components
    .map((c: any, idx: number) => {
      const materialName = c.material?.name || "—";
      const materialCode = c.material?.code || "—";
      const unit = c.material?.unit || "adet";
      const qtyPer = Number(c.quantityPer) || 0;
      const perUnit = unitConsumption(qtyPer, produceQty);

      return `<tr>
          <td class="num">${idx + 1}</td>
          <td>${esc(materialCode)}</td>
          <td>${esc(materialName)}</td>
          <td class="num">${fmtQty(perUnit)} ${esc(unit)}</td>
          <td class="num total-col">${fmtQty(qtyPer)} ${esc(unit)}</td>
        </tr>`;
    })
    .join("");

    const isSplit = bom.productName.includes(" — ");
    const productCode = isSplit ? bom.productName.split(" — ")[0] : "—";
    const productNameStr = isSplit ? bom.productName.split(" — ").slice(1).join(" — ") : bom.productName;
    const bomName = bom.description ? bom.description : "Reçete";

    return `<div class="bom-page">
    <header style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; border-bottom: 2px solid #cbd5e1; padding-bottom: 12px; font-family: Arial, sans-serif;">
      <div style="display: flex; gap: 16px; align-items: center;">
        <div style="width: 70px; height: 70px; background-color: #000; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: bold; font-size: 10px; text-align: center; border-radius: 4px;">
          ${esc(companyInitials(companyNameOf(companySettings)))}
        </div>
        <div>
          <h1 style="font-size: 16px; font-weight: bold; margin: 0 0 6px 0; color: #0f172a;">
            ${esc(companyNameOf(companySettings))}
          </h1>
          <div style="font-size: 10px; color: #475569; line-height: 1.5;">
            ${esc(companySettings?.address || "Adres bilgisi bulunamadı.")}<br/>
            Tel: ${esc(companySettings?.phone || "-")} &nbsp;|&nbsp; E-posta: ${esc(companySettings?.email || "-")}<br/>
            V.Dairesi: ${esc(companySettings?.taxOffice || "-")} &nbsp;|&nbsp; V.No: ${esc(companySettings?.taxNumber || "-")}
          </div>
        </div>
      </div>
      <div style="text-align: right;">
        <h2 style="font-size: 16px; font-weight: bold; margin: 0 0 4px 0; color: #0f172a;">HAMMADDE İHTİYAÇ LİSTESİ</h2>
        <div style="font-size: 11px; color: #64748b; font-weight: 500;">
          Reçete No: ${esc(bom.code)}
        </div>
      </div>
    </header>

    <div class="meta">
      <div><div class="label">Ürün Kodu</div><div class="value">${esc(productCode)}</div></div>
      <div><div class="label">Ürün Adı</div><div class="value">${esc(productNameStr)}</div></div>
      <div><div class="label">Reçete Kodu / Adı</div><div class="value">${esc(bom.code)} / ${esc(bomName)}</div></div>
      <div><div class="label">Oluşturma Tarihi</div><div class="value">${fmtDate(bom.createdAt)}</div></div>
      <div><div class="label">Bağlı Sipariş No</div><div class="value">${isLinked ? esc(bom.order?.orderNo) : "Bağlantısız"}</div></div>
      <div><div class="label">Müşteri / Cari</div><div class="value">${isLinked ? esc(bom.order?.customer?.companyName || "—") : "—"}</div></div>
      <div><div class="label">Üretilecek Miktar</div><div class="value">${produceQty} Adet</div></div>
      <div><div class="label">Bileşen Sayısı</div><div class="value">${bom.components.length}</div></div>
    </div>

    <h2>Gerekli Hammaddeler / Malzemeler</h2>
    <table>
      <thead>
        <tr>
          <th class="num">#</th>
          <th>Stok Kodu</th>
          <th>Hammadde Adı</th>
          <th class="num">Birim Tüketim</th>
          <th class="num total-col">TOPLAM İHTİYAÇ</th>
        </tr>
      </thead>
      <tbody>${itemsHtml || '<tr><td colspan="5" style="text-align:center;color:#94a3b8">Hammadde eklenmemiş.</td></tr>'}</tbody>
    </table>

    ${bom.description ? `<h2>Açıklama / Üretim Notu</h2><div class="notes">${esc(bom.description)}</div>` : ""}
    <div class="printed">Yazdırma: ${esc(printedAt)}</div>
  </div>`;
}

export async function buildMrpPrintHtml(
  bomId: string,
  isDemo: boolean,
): Promise<string | null> {
  const bom = await prisma.bom.findFirst({
    where: { id: bomId, isDemo },
    include: {
      order: {
        include: {
          customer: { select: { companyName: true } },
          items: true,
        },
      },
      components: {
        include: { material: true },
      },
    },
  });

  if (!bom) return null;

  const printedAt = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());
  const companySettings = await getCompanySettings(isDemo);

  return wrapPrintDocument(
    `Hammadde İhtiyaç Listesi - ${bom.code}`,
    generateBomPageHtml(bom, companySettings, printedAt),
    sharedCss
  );
}

export async function buildOrderMrpPrintHtml(
  orderId: string,
  isDemo: boolean,
): Promise<string | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo },
    include: {
      customer: { select: { companyName: true, code: true } },
      supplier: { select: { companyName: true, code: true } },
      items: { orderBy: { lineNo: "asc" } },
      boms: {
        include: {
          components: {
            include: {
              material: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                  unit: true,
                  currentStock: true,
                },
              },
            },
          },
        },
        orderBy: { code: "asc" },
      },
    },
  });

  if (!order || order.boms.length === 0) return null;

  const printedAt = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());
  const companySettings = await getCompanySettings(isDemo);

  const partyName =
    order.partyType === "TEDARIKCI"
      ? order.supplier?.companyName
      : order.customer?.companyName;
  const partyCode =
    order.partyType === "TEDARIKCI" ? order.supplier?.code : order.customer?.code;

  type Agg = {
    materialId: string;
    code: string;
    name: string;
    unit: string;
    currentStock: number;
    total: number;
    usedIn: string[];
  };
  const aggMap = new Map<string, Agg>();

  const productBlocks = order.boms
    .map((bom, bomIdx) => {
      const produceQty = Number(bom.outputQty) || 0;
      const rows = bom.components
        .map((c, i) => {
          const mat = c.material;
          const qtyPer = Number(c.quantityPer) || 0;
          const perUnit = unitConsumption(qtyPer, produceQty);
          const unit = mat?.unit || "adet";
          const code = mat?.code || "—";
          const name = mat?.name || "—";
          const mid = mat?.id || `unknown-${bom.id}-${i}`;

          const cleanBomName = bom.productName.split(" - ")[0].trim();
          const prev = aggMap.get(mid);
          if (prev) {
            prev.total += qtyPer;
            if (!prev.usedIn.includes(cleanBomName)) prev.usedIn.push(cleanBomName);
          } else {
            aggMap.set(mid, {
              materialId: mid,
              code,
              name,
              unit,
              currentStock: mat?.currentStock ?? 0,
              total: qtyPer,
              usedIn: [cleanBomName],
            });
          }

          return `<tr>
            <td class="num">${i + 1}</td>
            <td>${esc(code)}</td>
            <td>${esc(name)}</td>
            <td class="num">${fmtQty(perUnit)} ${esc(unit)}</td>
            <td class="num total-col">${fmtQty(qtyPer)} ${esc(unit)}</td>
          </tr>`;
        })
        .join("");

      const cleanBomName = bom.productName.split(" - ")[0].trim();
      return `
        <h3 class="product-title">${bomIdx + 1}. ${esc(cleanBomName)} <span>— ${esc(bom.code)} · ${produceQty} adet</span></h3>
        <table>
          <thead>
            <tr>
              <th class="num">#</th>
              <th>Stok Kodu</th>
              <th>Hammadde Adı</th>
              <th class="num">Birim Tüketim</th>
              <th class="num total-col">TOPLAM İHTİYAÇ</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="5" style="text-align:center;color:#94a3b8">Bileşen yok</td></tr>'}</tbody>
        </table>`;
    })
    .join("");

  const aggregates = [...aggMap.values()].sort((a, b) => a.code.localeCompare(b.code, "tr"));
  const aggRows = aggregates
    .map((a, i) => {
      const short = Math.max(0, a.total - Math.max(0, a.currentStock));
      const stockCls = short > 0 ? "stock-low" : "stock-ok";
      return `<tr>
        <td class="num">${i + 1}</td>
        <td>${esc(a.code)}</td>
        <td>${esc(a.name)}<div class="used-in">${esc(a.usedIn.join(" · "))}</div></td>
        <td class="num total-col">${fmtQty(a.total)} ${esc(a.unit)}</td>
        <td class="num">${fmtQty(a.currentStock)} ${esc(a.unit)}</td>
        <td class="num ${stockCls}">${fmtQty(short)} ${esc(a.unit)}</td>
      </tr>`;
    })
    .join("");

  return wrapPrintDocument(
    `Hammadde İhtiyaç Toplu Liste - Sipariş: ${order.orderNo}`,
    `
  <header style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; border-bottom: 2px solid #cbd5e1; padding-bottom: 12px; font-family: Arial, sans-serif;">
    <div style="display: flex; gap: 16px; align-items: center;">
      <div style="width: 70px; height: 70px; background-color: #000; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: bold; font-size: 10px; text-align: center; border-radius: 4px;">
        ${esc(companyInitials(companyNameOf(companySettings)))}
      </div>
      <div>
        <h1 style="font-size: 16px; font-weight: bold; margin: 0 0 6px 0; color: #0f172a;">
          ${esc(companyNameOf(companySettings))}
        </h1>
        <div style="font-size: 10px; color: #475569; line-height: 1.5;">
          ${esc(companySettings?.address || "Adres bilgisi bulunamadı.")}<br/>
          Tel: ${esc(companySettings?.phone || "-")} &nbsp;|&nbsp; E-posta: ${esc(companySettings?.email || "-")}<br/>
          V.Dairesi: ${esc(companySettings?.taxOffice || "-")} &nbsp;|&nbsp; V.No: ${esc(companySettings?.taxNumber || "-")}
        </div>
      </div>
    </div>
    <div style="text-align: right;">
      <h2 style="font-size: 16px; font-weight: bold; margin: 0 0 4px 0; color: #0f172a;">HAMMADDE İHTİYAÇ LİSTESİ</h2>
      <div style="font-size: 11px; color: #64748b; font-weight: 500;">
        Sipariş No: ${esc(order.orderNo)}
      </div>
    </div>
  </header>

  <div class="meta">
    <div><div class="label">Müşteri / Cari</div><div class="value">${esc(partyName || "—")}${partyCode ? ` (${esc(partyCode)})` : ""}</div></div>
    <div><div class="label">Sipariş Tarihi</div><div class="value">${fmtDate(order.createdAt)}</div></div>
    <div><div class="label">Ürün Reçetesi</div><div class="value">${order.boms.length} adet</div></div>
    <div><div class="label">Farklı Hammadde</div><div class="value">${aggregates.length} kalem</div></div>
  </div>

  <h2>Ürün Bazlı Reçeteler</h2>
  ${productBlocks}

  <h2>Toplam Hammadde İhtiyacı (Satın Alma Özeti)</h2>
  <table>
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Stok Kodu</th>
        <th>Hammadde / Kullanıldığı Ürünler</th>
        <th class="num total-col">TOPLAM İHTİYAÇ</th>
        <th class="num">Mevcut Stok</th>
        <th class="num">Eksik</th>
      </tr>
    </thead>
    <tbody>${aggRows || '<tr><td colspan="6" style="text-align:center;color:#94a3b8">Hammadde yok</td></tr>'}</tbody>
  </table>

  <div class="footer">
    <div class="sigbox">Hazırlayan<br/><br/><br/></div>
    <div class="sigbox">Üretim Onayı<br/><br/><br/></div>
    <div class="sigbox">Satın Alma<br/><br/><br/></div>
  </div>
  <div class="printed">Yazdırma: ${esc(printedAt)}</div>
    `,
    sharedCss
  );
}
