import Link from "next/link";
import { ArrowLeft, ArrowDownUp } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter, sharedScope } from "@/lib/demo-scope";
import { Pagination } from "@/components/Pagination";
import StockMovementFilters from "./StockMovementFilters";
import { buildCariPartyList } from "@/lib/quote-party";
import { Badge } from "@/components/Badge";
import { movementType, materialCategory } from "@/lib/constants";
import { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(d);
}

function fmtNum(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

export default async function StockMovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getSession();
  const scope = demoFilter(session);
  const shared = sharedScope(session);

  const sp = await searchParams;
  const page = typeof sp.page === "string" ? parseInt(sp.page, 10) || 1 : 1;
  const limit = 25;
  const skip = (page - 1) * limit;

  const type = typeof sp.type === "string" ? sp.type : undefined;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const materialId = typeof sp.materialId === "string" ? sp.materialId : undefined;
  const supplierId = typeof sp.supplierId === "string" ? sp.supplierId : undefined;
  const orderId = typeof sp.orderId === "string" ? sp.orderId : undefined;
  const startDate = typeof sp.startDate === "string" ? sp.startDate : undefined;
  const endDate = typeof sp.endDate === "string" ? sp.endDate : undefined;

  const where: Prisma.StockMovementWhereInput = { isDemo: scope.isDemo };
  
  if (type) where.type = type;
  if (category) where.material = { category };
  if (materialId) where.materialId = materialId;
  if (supplierId) where.supplierId = supplierId;
  if (orderId) where.orderId = orderId;
  
  if (startDate || endDate) {
    where.date = {};
    if (startDate) where.date.gte = new Date(startDate);
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      where.date.lte = e;
    }
  }

  const [total, movements, materials, suppliers, customers, orders] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      include: {
        material: { select: { name: true, code: true, unit: true, category: true } },
        supplier: { select: { companyName: true } },
        order: { select: { orderNo: true, customer: { select: { companyName: true } } } },
        customer: { select: { companyName: true } },
      },
      orderBy: { date: "desc" },
      skip,
      take: limit,
    }),
    prisma.material.findMany({ where: { ...shared, deletedAt: null }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, code: true, companyName: true }, orderBy: { companyName: "asc" } }),
    prisma.customer.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, code: true, companyName: true }, orderBy: { companyName: "asc" } }),
    prisma.order.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, select: { id: true, orderNo: true }, orderBy: { createdAt: "desc" } }),
  ]);

  const actorIds = [...new Set(movements.map((m) => m.createdById).filter((id): id is string => Boolean(id)))];
  const actors = actorIds.length
    ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, fullName: true } })
    : [];
  const actorName = new Map(actors.map((u) => [u.id, u.fullName]));

  const totalPages = Math.ceil(total / limit);

  const matOpts = materials.map(m => ({ id: m.id, name: `${m.name} (${m.code})` }));
  const cariParties = buildCariPartyList(customers, suppliers);
  const ordOpts = orders.map(o => ({ id: o.id, name: o.orderNo }));

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/modul/stok" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600 dark:hover:text-sky-400">
        <ArrowLeft className="h-4 w-4" />
        Stok Yönetimi
      </Link>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-zinc-100 shadow-sm shadow-blue-500/20">
          <ArrowDownUp className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Stok Hareketleri</h1>
          <p className="text-sm text-slate-500">Tüm giriş ve çıkış işlemlerinin detaylı dökümü</p>
        </div>
      </header>

      <StockMovementFilters materials={matOpts} parties={cariParties} orders={ordOpts} />

      <div className="mb-4 overflow-x-auto erp-card rounded-2xl">
        <table className="erp-data-table w-full min-w-[1100px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.03] dark:text-zinc-100/40">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Tarih</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Stok Kodu</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Malzeme</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Kategori</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Tip</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Miktar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Lot / Seri</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Tedarikçi</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Sipariş</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Müşteri</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Not</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium dark:border-white/[0.08]">Yapan</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => {
              const typeCfg = movementType(m.type);
              const sign = m.type === "GIRIS" ? "+" : "-";
              const isGiris = m.type === "GIRIS";
              
              const mName = m.material?.name || "Bilinmiyor";
              const mCode = m.material?.code || "-";
              const mUnit = m.material?.unit || "";
              const catCfg = m.material?.category ? materialCategory(m.material.category) : null;
              
              const customerName = m.customer?.companyName || m.order?.customer?.companyName || "-";
              
              return (
                <tr key={m.id} className="group align-middle transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] text-slate-500 dark:text-zinc-400">
                    {fmtDate(m.date)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] font-mono text-xs text-slate-500">
                    <Link href={`/modul/stok/${m.materialId}`} className="hover:text-sky-600">{mCode}</Link>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] font-medium text-slate-800 dark:text-zinc-100">
                    <Link href={`/modul/stok/${m.materialId}`} className="hover:text-sky-600">{mName}</Link>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06]">
                    {catCfg ? <Badge className={catCfg.badge}>{catCfg.label}</Badge> : "—"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06]">
                    <Badge className={typeCfg.badge}>{typeCfg.label}</Badge>
                  </td>
                  <td className={`border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] font-semibold ${isGiris ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-500"}`}>
                    {sign}{fmtNum(m.quantity)} {mUnit}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] text-slate-600 dark:text-zinc-300">
                    {m.lotNo || "-"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] text-slate-600 dark:text-zinc-300 truncate max-w-[120px]" title={m.supplier?.companyName || "-"}>
                    {m.supplier?.companyName || "-"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] font-mono text-xs text-slate-500">
                    {m.orderId ? (
                      <Link href={`/modul/siparis?q=${m.order?.orderNo}`} className="hover:text-sky-600">{m.order?.orderNo}</Link>
                    ) : "-"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] text-slate-600 dark:text-zinc-300 truncate max-w-[120px]" title={customerName}>
                    {customerName}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] text-slate-500 dark:text-zinc-400 text-xs max-w-[150px] truncate" title={m.note || ""}>
                    {m.note || "-"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-4 py-3 dark:border-white/[0.06] text-slate-600 dark:text-zinc-300">
                    {(m.createdById && actorName.get(m.createdById)) || (m.referenceType?.startsWith("KALITE") ? "Otomatik · kalite" : "—")}
                  </td>
                </tr>
              );
            })}
            {movements.length === 0 && (
              <tr>
                <td colSpan={12} className="border-b border-slate-100 px-6 py-12 text-center text-slate-400 dark:border-white/[0.06] dark:text-zinc-500">
                  Sonuç bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} limit={limit} />
    </div>
  );
}
