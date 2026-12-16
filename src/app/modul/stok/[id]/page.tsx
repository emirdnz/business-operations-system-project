import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter, sharedScope } from "@/lib/demo-scope";
import { Badge, BadgeCritical } from "@/components/Badge";
import { materialCategory } from "@/lib/constants";
import { moneyNum } from "@/lib/money";
import { creatorDisplayName } from "@/lib/creator";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";
import NewRequestForm from "../../satin-alma/NewRequestForm";

import EditMaterialForm from "./EditMaterialForm";
import MovementHistoryTable, { type MovementHistoryRow } from "./MovementHistoryTable";
import MovementForm from "../MovementForm";
import { buildCariPartyList } from "@/lib/quote-party";
import { stokEksiMi } from "@/lib/stok-liste";

export const dynamic = "force-dynamic";

const TZ = "Europe/Istanbul";
function fmtDay(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(d);
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}
function fmtMoney(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(n);
}

const LABEL = `text-xs font-medium uppercase tracking-wide ${ERP_MUTED}`;

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const fiyatGorur = session?.role !== "OPERATOR";

  const [material, suppliers, orders, lots, movements, openRequests] = await Promise.all([
    prisma.material.findFirst({
      where: { id, ...shared },
      include: {
        customerParts: {
          include: {
            customer: { select: { companyName: true } },
            supplier: { select: { companyName: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.supplier.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, code: true, companyName: true } }),
    prisma.order.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, orderNo: true, customerId: true, customer: { select: { companyName: true } } } }),
    prisma.stockLot.findMany({ where: { materialId: id, quantity: { gt: 0 } }, include: { supplier: { select: { companyName: true } } }, orderBy: { receivedAt: "desc" } }),
    prisma.stockMovement.findMany({
      where: { materialId: id, isDemo: scope.isDemo },
      orderBy: { date: "asc" },
      include: {
        supplier: { select: { companyName: true } },
        customer: { select: { companyName: true } },
        order: { select: { orderNo: true, customer: { select: { companyName: true } } } },
      },
    }),
    prisma.purchaseRequest.findMany({
      where: { materialId: id, isDemo: scope.isDemo, status: { in: ["Onay Bekliyor", "Onaylandı"] } },
      select: { id: true, requestNo: true, status: true, qty: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  if (!material) notFound();

  const materialOpts = [{ id: material.id, code: material.code, name: material.name, unit: material.unit }];
  const orderOpts = orders.map((o) => ({ id: o.id, orderNo: o.orderNo, customerId: o.customerId, customerName: o.customer?.companyName || null }));
  const cariParties = buildCariPartyList([], suppliers);

  const actorIds = [...new Set(movements.map((m) => m.createdById).filter((v): v is string => Boolean(v)))];
  const actors = actorIds.length
    ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, fullName: true } })
    : [];
  const actorName = new Map(actors.map((u) => [u.id, u.fullName]));

  const rows: MovementHistoryRow[] = [];
  const net = movements.reduce((s, m) => s + (m.type === "GIRIS" ? m.quantity : -m.quantity), 0);
  const gap = Math.round((material.currentStock - net) * 1e6) / 1e6;
  const opening = Math.abs(gap) > 0.0001 ? gap : 0;
  let running = opening;
  if (opening !== 0) {
    const first = movements[0]?.date;
    rows.push({
      id: "onceki-bakiye",
      date: (first && first < material.createdAt ? first : material.createdAt).toISOString(),
      type: opening > 0 ? "GIRIS" : "CIKIS",
      quantity: Math.abs(opening),
      unit: material.unit,
      balance: opening,
      lotNo: null,
      unitPrice: null,
      party: null,
      orderNo: null,
      note: "Önceki bakiye (hareket kaydı yok)",
      actor: null,
    });
  }
  for (const mv of movements) {
    running += mv.type === "GIRIS" ? mv.quantity : -mv.quantity;
    rows.push({
      id: mv.id,
      date: mv.date.toISOString(),
      type: mv.type,
      quantity: mv.quantity,
      unit: mv.unit,
      balance: running,
      lotNo: mv.lotNo,
      unitPrice: mv.unitPrice == null || !fiyatGorur ? null : moneyNum(mv.unitPrice),
      party: mv.supplier?.companyName ?? mv.customer?.companyName ?? mv.order?.customer?.companyName ?? null,
      orderNo: mv.order?.orderNo ?? null,
      note: mv.note,
      actor:
        (mv.createdById && actorName.get(mv.createdById)) ||
        (mv.referenceType?.startsWith("KALITE") ? "Otomatik · kalite" : null),
    });
  }
  rows.reverse();

  const totalIn = rows.filter((m) => m.type === "GIRIS").reduce((s, m) => s + m.quantity, 0);
  const totalOut = rows.filter((m) => m.type === "CIKIS").reduce((s, m) => s + m.quantity, 0);
  const isNegative = stokEksiMi(material);
  const cat = materialCategory(material.category);
  const hasCritical = material.criticalLevel > 0;
  const isCritical = hasCritical && material.currentStock <= material.criticalLevel;
  const scaleMax = Math.max(material.criticalLevel * 2, material.currentStock, 1);
  const fillPct = Math.max(0, Math.min(100, (material.currentStock / scaleMax) * 100));
  const critPct = (material.criticalLevel / scaleMax) * 100;

  const rawMaterialLabel =
    (material.category === "URUN" || material.category === "HAMMADDE") && material.rawMaterial
      ? (MATERIAL_TYPES.find((t) => t.value === material.rawMaterial)?.label ?? material.rawMaterial)
      : null;
  const creator = creatorDisplayName(material.createdByName);

  const purchasePreset = {
    materialId: material.id,
    supplierId: material.customerParts.find((cp) => cp.supplierId)?.supplierId ?? undefined,
    priority: (isCritical ? "Acil" : "Normal") as "Acil" | "Normal",
    note: isCritical
      ? `Kritik seviye ${fmtNum(material.criticalLevel)} ${material.unit}, mevcut ${fmtNum(material.currentStock)} ${material.unit}.`
      : undefined,
  };
  const openRequest = openRequests[0];

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/modul/stok" className={`mb-5 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}>
        <ArrowLeft className="h-4 w-4" />
        Hammadde & Stok
      </Link>

      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={`text-2xl font-semibold tracking-tight ${ERP_HEADING}`}>{material.name}</h1>
            <Badge className={cat.badge}>{cat.label}</Badge>
            {(isNegative || isCritical) && <BadgeCritical>{isNegative ? "Eksi stok" : "Kritik seviyede"}</BadgeCritical>}
          </div>
          <p className={`mt-1 text-sm ${ERP_MUTED}`}>
            <span className="font-mono">{material.code}</span>
            <span className="mx-1.5">·</span>
            {creator ? `${creator} oluşturdu` : "Oluşturan kaydı yok"}
            <span className="mx-1.5">·</span>
            {fmtDay(material.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MovementForm materials={materialOpts} parties={cariParties} orders={orderOpts} />
          <NewRequestForm
            materials={[material]}
            parties={cariParties}
            preset={purchasePreset}
            triggerLabel="Satın alma talebi"
            triggerClassName={ERP_BTN_SECONDARY}
          />
          <EditMaterialForm material={material} />
        </div>
      </header>

      <section className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={ERP_CARD_PAD}>
          <p className={LABEL}>Stok durumu</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className={`text-3xl font-semibold tabular-nums ${isCritical || isNegative ? "text-rose-600 dark:text-rose-400" : ERP_HEADING}`}>
              {fmtNum(material.currentStock)}
            </span>
            <span className={`text-sm ${ERP_MUTED}`}>{material.unit} mevcut</span>
          </div>
          {isNegative && (
            <p className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              Üretimde kullanılan miktar kayıtlı stoktan fazla. Eksik alış girişini ekleyin; stok kendiliğinden düzelir.
            </p>
          )}

          {hasCritical ? (
            <div className="mt-4">
              <div className="relative h-2 rounded-full bg-[var(--color-inset)]" aria-hidden>
                <div
                  className={`h-2 rounded-full ${isCritical ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{ width: `${fillPct}%` }}
                />
                <div className="absolute -top-1 h-4 w-0.5 rounded bg-[var(--color-text-muted)]" style={{ left: `${critPct}%` }} />
              </div>
              <p className={`mt-2 text-xs ${ERP_MUTED}`}>
                Kritik seviye {fmtNum(material.criticalLevel)} {material.unit} ·{" "}
                <span className={isCritical ? "font-medium text-rose-600 dark:text-rose-400" : "font-medium text-emerald-600 dark:text-emerald-400"}>
                  {isCritical ? "seviyeye inildi, sipariş gerekli" : "üstünde"}
                </span>
              </p>
              {isCritical &&
                (openRequest ? (
                  <p className="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/[0.06] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
                    Açık satın alma talebi var:{" "}
                    <Link href="/modul/satin-alma" className="font-mono font-semibold text-sky-600 hover:underline dark:text-sky-400">
                      {openRequest.requestNo || "talep"}
                    </Link>{" "}
                    · {fmtNum(openRequest.qty)} {material.unit} · {openRequest.status}
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/[0.06] px-3 py-2">
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                      Kritik seviyeye inildi. Satın alma talebi oluşturulsun mu?
                    </p>
                    <NewRequestForm
                      materials={[material]}
                      parties={cariParties}
                      preset={purchasePreset}
                      triggerLabel="Talep oluştur"
                      triggerClassName={ERP_BTN_PRIMARY}
                    />
                  </div>
                ))}
            </div>
          ) : (
            <p className={`mt-4 text-xs ${ERP_MUTED}`}>Kritik seviye tanımlı değil — Düzenle&apos;den girilebilir.</p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--color-panel-border)] pt-4">
            <div>
              <p className={LABEL}>Toplam giriş</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                +{fmtNum(totalIn)} <span className="text-sm font-normal">{material.unit}</span>
              </p>
            </div>
            <div>
              <p className={LABEL}>Toplam çıkış</p>
              <p className={`mt-1 text-lg font-semibold tabular-nums ${totalOut > 0 ? "text-rose-600 dark:text-rose-400" : ERP_HEADING}`}>
                {totalOut > 0 ? "−" : ""}{fmtNum(totalOut)} <span className="text-sm font-normal">{material.unit}</span>
              </p>
            </div>
          </div>
        </div>

        <div className={ERP_CARD_PAD}>
          <p className={LABEL}>Kart bilgileri</p>
          <dl className="mt-3 grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
            <dt className={ERP_MUTED}>Birim</dt>
            <dd className={ERP_HEADING}>{material.unit}</dd>

            {rawMaterialLabel && (
              <>
                <dt className={ERP_MUTED}>Hammadde cinsi</dt>
                <dd className={ERP_HEADING}>{rawMaterialLabel}</dd>
              </>
            )}

            {material.barLengthMm != null && material.barLengthMm > 0 && (
              <>
                <dt className={ERP_MUTED}>Çubuk boyu</dt>
                <dd className={`tabular-nums ${ERP_HEADING}`}>{fmtNum(material.barLengthMm)} mm</dd>
              </>
            )}

            {(material.category === "URUN" || material.category === "YARI_MAMUL") && (
              <>
                <dt className={ERP_MUTED}>İşlenmiş net ağırlık</dt>
                <dd className={material.netWeightGr ? `tabular-nums ${ERP_HEADING}` : ERP_MUTED}>
                  {material.netWeightGr ? `${fmtNum(material.netWeightGr)} gr` : "— (teklifte pirinç talaş iadesi için girilebilir)"}
                </dd>
              </>
            )}

            <dt className={ERP_MUTED}>Carinin ürün kodu</dt>
            <dd className={material.partyProductCode ? ERP_HEADING : ERP_MUTED}>{material.partyProductCode || "—"}</dd>

            <dt className={ERP_MUTED}>Eşleşen cariler</dt>
            <dd>
              {material.customerParts.length > 0 ? (
                <ul className="flex flex-col gap-1.5">
                  {material.customerParts.map((cp) => (
                    <li key={cp.id} className="flex min-w-0 items-center gap-2">
                      <Badge
                        className={
                          cp.supplierId
                            ? "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                            : "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        }
                      >
                        {cp.supplierId ? "Tedarikçi" : "Müşteri"}
                      </Badge>
                      <span className={`truncate ${ERP_HEADING}`}>{cp.customer?.companyName ?? cp.supplier?.companyName ?? "—"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className={ERP_MUTED}>Yok — Düzenle&apos;den eklenir</span>
              )}
            </dd>

            {material.notes && (
              <>
                <dt className={ERP_MUTED}>Notlar</dt>
                <dd className={`whitespace-pre-line ${ERP_HEADING}`}>{material.notes}</dd>
              </>
            )}
          </dl>
        </div>
      </section>

      {lots.length > 0 && (
        <section className="mb-8">
          <h2 className={`mb-3 text-base font-semibold ${ERP_HEADING}`}>Lot / parti stokları</h2>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Lot no</th>
                  <th className="text-right">Miktar</th>
                  <th className="text-right">Birim fiyat</th>
                  <th>Tedarikçi</th>
                  <th>Giriş tarihi</th>
                  <th>Lokasyon</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((l) => (
                  <tr key={l.id}>
                    <td className="font-mono">{l.lotNo}</td>
                    <td className="text-right font-medium tabular-nums">{fmtNum(l.quantity)} {material.unit}</td>
                    <td className="text-right tabular-nums">{l.unitPrice && fiyatGorur ? fmtMoney(moneyNum(l.unitPrice)) : "—"}</td>
                    <td>{l.supplier?.companyName || "—"}</td>
                    <td>{fmtDay(l.receivedAt)}</td>
                    <td>{l.location || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <MovementHistoryTable rows={rows} />
    </div>
  );
}
