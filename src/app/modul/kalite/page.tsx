import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck, XCircle, Percent } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { qcResult, defectType } from "@/lib/constants";
import { orderPartyName } from "@/lib/order-party";
import NewQualityCheckForm from "./NewQualityCheckForm";
import QualityCheckList from "./QualityCheckList";
import { resolveLatestQtyRevision } from "@/lib/order-revision";
import { workOrderMatchesItem, resolveItemProduction } from "@/lib/work-order-match";
import { PackageOpen, ChevronDown } from "lucide-react";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

export default async function KalitePage() {
  const session = await getSession();
  const scope = demoFilter(session);
  const [checks, orders, pendingItems, qcAgg, employees] = await Promise.all([
    prisma.qualityCheck.findMany({
      where: { order: { isDemo: scope.isDemo } },
      orderBy: { date: "desc" },
      take: 25,
      include: {
        order: {
          include: {
            customer: { select: { companyName: true } },
            supplier: { select: { companyName: true } },
          },
        },
        orderItem: { select: { description: true } },
      },
    }),
    prisma.order.findMany({
      where: { status: { notIn: ["IPTAL"] }, isDemo: scope.isDemo },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
        items: true,
        workOrders: {
          where: { deletedAt: null, status: { not: "IPTAL" } },
          select: { producedQty: true, scrapQty: true, orderItemId: true, bom: { select: { outputMaterialId: true } } },
        },
      },
    }),
    prisma.orderItem.findMany({
      where: { 
        order: { status: { notIn: ["IPTAL", "TESLIM"] }, isDemo: scope.isDemo },
        status: { notIn: ["SEVK_BEKLIYOR", "KISMI_TESLIM", "TESLIM", "TAMAMLANDI"] },
      },
      orderBy: { id: "desc" },
      include: {
        order: {
          include: {
            customer: { select: { companyName: true } },
            supplier: { select: { companyName: true } },
            workOrders: { include: { bom: true } },
          },
        },
      },
    }).then(items => items.filter(item => {
      if (item.qcApprovedQty >= item.quantity) return false;
      
      const wos = item.order.workOrders.filter((wo) => !wo.deletedAt && workOrderMatchesItem(wo, item));
      
      if (wos.length === 0) {
         return ["KALITE", "SEVK_BEKLIYOR"].includes(item.order.status);
      }
      
      return wos.some(wo => wo.status === "TAMAMLANDI");
    })),
    prisma.qualityCheck.aggregate({
      where: { deletedAt: null, order: { isDemo: scope.isDemo } },
      _sum: { approvedQty: true, scrapCount: true },
    }),
    prisma.employee.findMany({
      where: { active: true, isDemo: scope.isDemo },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true }
    }),
  ]);

  const passed = qcAgg._sum.approvedQty ?? 0;
  const rejected = qcAgg._sum.scrapCount ?? 0;
  const total = passed + rejected;
  const rejectRate = total > 0 ? Math.round((rejected / total) * 1000) / 10 : 0;

  const orderPartyNames: Record<string, string> = {};
  checks.forEach(c => {
    if (c.order) orderPartyNames[c.order.id] = orderPartyName(c.order as any);
  });

  const orderOpts = orders.map((o) => {
    const revision = resolveLatestQtyRevision(o.historyJson);
    return {
      id: o.id,
      label: `${o.orderNo} — ${orderPartyName(o)}`,
      revisionSummary: revision ? revision.summary : null,
      revisionDate: revision ? revision.date.toISOString() : null,
      items: o.items.map(it => {
        const { produced, scrapped } = resolveItemProduction(o.workOrders, it);
        return {
          id: it.id,
          description: it.description,
          quantity: it.quantity,
          qcApprovedQty: it.qcApprovedQty,
          producedQty: produced,
          scrapQty: scrapped,
        };
      }),
    };
  });

  const cards = [
    { label: "Toplam Kontrol", value: String(total), icon: ShieldCheck, color: "from-slate-500 to-slate-700" },
    { label: "Geçti", value: String(passed), icon: CheckCircle2, color: "from-emerald-500 to-green-600" },
    { label: "Red", value: String(rejected), icon: XCircle, color: "from-rose-500 to-red-600" },
    { label: "Fire Oranı", value: `%${rejectRate}`, icon: Percent, color: "from-amber-500 to-orange-600" },
  ];

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-zinc-100">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">Kalite Kontrol & Fire</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{total} kontrol · {rejected} adet fire</p>
          </div>
        </div>
        <NewQualityCheckForm orders={orderOpts} employees={employees} />
      </header>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="erp-card rounded-2xl p-5">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{c.value}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">{c.label}</p>
            </div>
          );
        })}
      </section>

      {pendingItems.length > 0 && (
        <div className="mb-8 space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="font-semibold text-lg text-slate-800 dark:text-neutral-200">Kalite Onayı Bekleyen Sipariş Kalemleri</h2>
          </div>
          {(() => {
            const grouped = pendingItems.reduce((acc, item) => {
              const oId = item.order.id;
              if (!acc[oId]) acc[oId] = { order: item.order, items: [] };
              acc[oId].items.push(item);
              return acc;
            }, {} as Record<string, { order: any, items: typeof pendingItems }>);

            return Object.values(grouped).map(group => {
              const party = orderPartyName(group.order);
              return (
                <details key={group.order.id} className="group erp-card rounded-xl open:bg-[var(--color-inset)] transition-all">
                  <summary className="flex cursor-pointer list-none items-center justify-between p-4 outline-none hover:bg-slate-50 dark:hover:bg-zinc-800/80 rounded-xl transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                        <PackageOpen className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-800 dark:text-zinc-100">Sipariş: {group.order.orderNo}</h3>
                        <p className="text-xs font-medium text-slate-500">{party}</p>
                      </div>
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        {group.items.length} Kalem Bekliyor
                      </span>
                    </div>
                    <div className="flex items-center justify-center h-8 w-8 rounded-full bg-slate-100 text-slate-500 group-open:rotate-180 transition-transform duration-200 dark:bg-zinc-800 dark:text-slate-400">
                      <ChevronDown className="h-4 w-4" />
                    </div>
                  </summary>

                  <div className="border-t border-slate-200 p-4 dark:border-white/5 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                        <tr>
                          <th className="whitespace-nowrap px-4 py-3 font-medium">Kalem Bilgisi</th>
                          <th className="whitespace-nowrap px-4 py-3 font-medium text-right">Aksiyon</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {group.items.map((pi) => (
                          <tr key={pi.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                            <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-400 font-medium">
                              {pi.description} <span className="ml-2 text-xs text-slate-400 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded">{pi.quantity} adet</span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <NewQualityCheckForm orders={orderOpts} defaultOrderId={pi.orderId} defaultOrderItemId={pi.id} label="Kalite Yap" variant="primary" employees={employees} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              );
            });
          })()}
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-neutral-200">Geçmiş Kontroller</h2>
      <QualityCheckList 
        checks={checks.map(c => ({
          id: c.id,
          qualityNo: c.qualityNo,
          date: c.date,
          result: c.result,
          defectType: c.defectType,
          scrapCount: c.scrapCount,
          measurement: c.measurement,
          inspector: c.inspector,
          order: c.order ? { id: c.order.id, orderNo: c.order.orderNo } : null,
          orderItem: c.orderItem ? { description: (c.orderItem as any).description } : null
        }))} 
        orderPartyNames={orderPartyNames}
        canEdit={session?.role === "YONETIM" || session?.role === "ADMIN"}
      />
    </div>
  );
}
