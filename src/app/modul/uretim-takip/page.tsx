import Link from "next/link";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { canMutate } from "@/lib/roles";
import { buildStageKpis, type UretimTakipOrder } from "@/lib/production-tracking";
import UretimTakipBoard from "./UretimTakipBoard";

export const dynamic = "force-dynamic";

export default async function UretimTakipPage() {
  const session = await getSession();
  const scope = demoFilter(session);

  const ordersData = await prisma.order.findMany({
    where: {
      isDemo: scope.isDemo,
      status: { notIn: ["IPTAL"] },
      deletedAt: null,
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
      items: {
        select: { description: true },
        orderBy: { id: "asc" },
        take: 1,
      },
      _count: { select: { items: true } },
      workOrders: {
        where: { deletedAt: null },
        select: { id: true, status: true },
      },
      boms: { select: { id: true }, take: 1 },
      qualityChecks: { select: { id: true, result: true } },
    },
  });

  const orders: UretimTakipOrder[] = ordersData.map((order) => {
    const workOrders = order.workOrders ?? [];
    const qualityChecks = order.qualityChecks ?? [];

    return {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      priority: order.priority,
      dueDate: order.dueDate ? order.dueDate.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
      partyName: order.customer?.companyName ?? order.supplier?.companyName ?? "Bilinmiyor",
      itemCount: order._count.items,
      firstItemDescription: order.items[0]?.description ?? null,
      workOrderTotal: workOrders.length,
      workOrderCompleted: workOrders.filter((wo) => wo.status === "TAMAMLANDI").length,
      workOrderInProgress: workOrders.filter((wo) => wo.status === "URETIMDE").length,
      hasBom: (order.boms?.length ?? 0) > 0,
      qualityPassed: qualityChecks.some((qc) => qc.result === "GECTI"),
      qualityCount: qualityChecks.length,
    };
  });

  const statCards = buildStageKpis(orders);

  return (
    <div className="mx-auto max-w-[98%] px-4 py-6 md:px-8 md:py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600 dark:text-zinc-400 dark:hover:text-sky-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-zinc-100 shadow-sm">
            <LayoutDashboard className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
              Üretim Takip — Kontrol Kulesi
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Aktif siparişlerin operasyon durumunu izleyin, aşama geçişini karttan yapın.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/modul/siparis"
            className="erp-btn-secondary px-3 py-2 text-xs font-semibold"
          >
            Sipariş Modülü
          </Link>
          <Link
            href="/modul/is-emri"
            className="erp-btn-secondary px-3 py-2 text-xs font-semibold"
          >
            İş Emri
          </Link>
          <Link
            href="/modul/kalite"
            className="erp-btn-secondary px-3 py-2 text-xs font-semibold"
          >
            Kalite
          </Link>
        </div>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-7">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="erp-card rounded-2xl p-4"
            >
              <div
                className={`mb-2 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${c.gradient} text-zinc-100`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{c.value}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">{c.label}</p>
            </div>
          );
        })}
      </section>

      <UretimTakipBoard orders={orders} canEdit={canMutate(session?.role, "siparis")} />
    </div>
  );
}
