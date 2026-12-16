import Link from "next/link";
import { ArrowLeft, LayoutDashboard, ShoppingCart, Banknote, CheckCircle2, Truck, Trophy, Boxes, Cpu, ClipboardList, AlertTriangle, Wrench } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { CASH_MOVEMENT_WHERE } from "@/lib/finance-balance";
import { getSession, requirePageAccess } from "@/lib/auth";
import { demoFilter, sharedScope, financialScopeWhere } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { orderStatus } from "@/lib/constants";
import { moneyNum } from "@/lib/money";
import { isMachineRunning, isMachineDown, ACTIVE_WORKORDER_STATUSES } from "@/lib/machine-status";
import { DashboardCharts } from "@/components/DashboardCharts";

export const dynamic = "force-dynamic";

function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export default async function DashboardPage() {
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN", "MUHASEBE"]);
  const shared = sharedScope(session);
  const finWhere = financialScopeWhere(session);
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const orderWhere = { isDemo: scope.isDemo };
  const qcWhere = { order: { isDemo: scope.isDemo } };

  const [
    orderCount, ordersByStatus, customerActive, materialsCritical, machines,
    qcTotal, qcReject, deliveredOrders, quotesWon, quotesDecided,
    incomeAgg, expenseAgg, monthOrders,
  ] = await Promise.all([
    prisma.order.count({ where: orderWhere }),
    prisma.order.groupBy({ by: ["status"], where: orderWhere, _count: { _all: true } }),
    prisma.customer.count({ where: { status: "AKTIF", isDemo: scope.isDemo } }),
    prisma.material.findMany({ where: { criticalLevel: { gt: 0 }, ...shared, deletedAt: null } }),
    prisma.machine.findMany({ where: shared, select: { status: true } }),
    prisma.qualityCheck.count({ where: qcWhere }),
    prisma.qualityCheck.count({ where: { ...qcWhere, result: "RED" } }),
    prisma.order.findMany({
      where: { ...orderWhere, deliveredDate: { not: null } },
      select: { dueDate: true, deliveredDate: true },
    }),
    prisma.quote.count({ where: { status: "KABUL", isDemo: scope.isDemo } }),
    prisma.quote.count({ where: { status: { in: ["KABUL", "RED"] }, isDemo: scope.isDemo } }),
    prisma.financialMovement.aggregate({ where: { ...finWhere, direction: "GELIR", currency: "TRY", ...CASH_MOVEMENT_WHERE }, _sum: { amount: true } }),
    prisma.financialMovement.aggregate({ where: { ...finWhere, direction: "GIDER", currency: "TRY", ...CASH_MOVEMENT_WHERE }, _sum: { amount: true } }),
    prisma.order.count({ where: { ...orderWhere, createdAt: { gte: startOfMonth } } }),
  ]);

  const criticalCount = materialsCritical.filter((m) => m.currentStock <= m.criticalLevel).length;
  const machineRunning = machines.filter((m) => isMachineRunning(m.status)).length;
  const fireRate = qcTotal > 0 ? Math.round((qcReject / qcTotal) * 1000) / 10 : 0;
  const onTime = deliveredOrders.filter((o) => !o.dueDate || (o.deliveredDate && o.deliveredDate <= o.dueDate)).length;
  const otd = deliveredOrders.length > 0 ? Math.round((onTime / deliveredOrders.length) * 1000) / 10 : 0;
  const winRate = quotesDecided > 0 ? Math.round((quotesWon / quotesDecided) * 1000) / 10 : 0;
  const income = moneyNum(incomeAgg._sum.amount);
  const expense = moneyNum(expenseAgg._sum.amount);
  const net = income - expense;

  const activeWorkOrdersCount = await prisma.workOrder.count({
    where: { status: { in: [...ACTIVE_WORKORDER_STATUSES] }, order: { isDemo: scope.isDemo } },
  });

  const brokenMachinesCount = machines.filter((m) => isMachineDown(m.status)).length;
  
  const kpis = [
    {
      label: "Kasa Bakiyesi",
      value: fmtTRY(net),
      sub: `Gelir: ${fmtTRY(income)} · Gider: ${fmtTRY(expense)}`,
      icon: Banknote,
      color: net >= 0 ? "from-emerald-500 to-green-600" : "from-rose-500 to-red-600",
      trend: net >= 0 ? "+" : "-",
      trendColor: net >= 0 ? "text-emerald-500" : "text-rose-500",
    },
    {
      label: "Aktif İş Emirleri",
      value: String(activeWorkOrdersCount),
      sub: "Bekleyen veya Üretimde",
      icon: ClipboardList,
      color: "from-sky-500 to-blue-600",
      trend: activeWorkOrdersCount > 0 ? "↑" : "—",
      trendColor: "text-sky-500",
    },
    {
      label: "Kritik Stok",
      value: String(criticalCount),
      sub: "Kritik seviyenin altında",
      icon: AlertTriangle,
      color: criticalCount > 0 ? "from-rose-500 to-red-600" : "from-emerald-500 to-green-600",
      trend: criticalCount > 0 ? "⚠" : "✓",
      trendColor: criticalCount > 0 ? "text-rose-500" : "text-emerald-500",
    },
    {
      label: "Arızalı Makine",
      value: String(brokenMachinesCount),
      sub: `${machineRunning} / ${machines.length} çalışıyor`,
      icon: Wrench,
      color: brokenMachinesCount > 0 ? "from-amber-500 to-orange-600" : "from-emerald-500 to-green-600",
      trend: brokenMachinesCount > 0 ? "↑" : "✓",
      trendColor: brokenMachinesCount > 0 ? "text-amber-500" : "text-emerald-500",
    },
  ];

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const sixMonthsMovements = await prisma.financialMovement.findMany({
    where: {
      ...finWhere,
      date: { gte: sixMonthsAgo },
      currency: "TRY",
      ...CASH_MOVEMENT_WHERE,
    },
    select: { date: true, amount: true, direction: true },
  });

  const monthNames = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  const monthlyFinance: { name: string; gelir: number; gider: number; sortKey: string }[] = [];
  
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    const mName = monthNames[d.getMonth()];
    const sortKey = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
    monthlyFinance.push({ name: mName, gelir: 0, gider: 0, sortKey });
  }

  for (const m of sixMonthsMovements) {
    const d = new Date(m.date);
    const sortKey = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
    const target = monthlyFinance.find(x => x.sortKey === sortKey);
    if (target) {
      if (m.direction === "GELIR") target.gelir += Number(m.amount);
      else if (m.direction === "GIDER") target.gider += Number(m.amount);
    }
  }

  const capacityData = {
    total: machines.length,
    running: machineRunning,
  };

  return (
    <div className="mx-auto max-w-6xl px-8 py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-zinc-100">
          <LayoutDashboard className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">KPI & Dashboard</h1>
          <p className="text-sm text-slate-500">Üretim, satış, finans ve kalite KPI&apos;ları — canlı</p>
        </div>
      </header>

      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-600">Anlık KPI</h2>
          <span className="text-[11px] text-slate-400 dark:text-zinc-600">Canlı · {new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</span>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="group erp-card relative overflow-hidden rounded-2xl p-5 transition hover:shadow-sm dark:shadow-none">
                <div className={`absolute -right-4 -top-4 h-20 w-20 rounded-full bg-gradient-to-br ${k.color} opacity-[0.08] transition group-hover:opacity-[0.14]`} />
                <div className="flex items-start justify-between mb-3">
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${k.color} text-white shadow-sm`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className={`text-sm font-bold ${k.trendColor}`}>{k.trend}</span>
                </div>
                <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-zinc-50">{k.value}</p>
                <p className="mt-0.5 text-[13px] font-semibold text-slate-600 dark:text-zinc-300">{k.label}</p>
                {k.sub && <p className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">{k.sub}</p>}
              </div>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="erp-card rounded-xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 dark:text-zinc-500">Bu ay sipariş</p>
              <p className="text-lg font-bold text-slate-800 dark:text-zinc-100">{monthOrders}</p>
            </div>
            <ShoppingCart className="h-6 w-6 text-slate-300 dark:text-zinc-700" />
          </div>
          <div className="erp-card rounded-xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 dark:text-zinc-500">Zamanında teslimat</p>
              <p className="text-lg font-bold text-slate-800 dark:text-zinc-100">%{otd}</p>
            </div>
            <Truck className="h-6 w-6 text-slate-300 dark:text-zinc-700" />
          </div>
          <div className="erp-card rounded-xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 dark:text-zinc-500">Teklif kazanma oranı</p>
              <p className="text-lg font-bold text-slate-800 dark:text-zinc-100">%{winRate}</p>
            </div>
            <Trophy className="h-6 w-6 text-slate-300 dark:text-zinc-700" />
          </div>
        </div>
      </section>

      <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Sipariş Durum Dağılımı</h2>
      <div className="erp-card rounded-2xl p-5">
        <div className="space-y-3">
          {ordersByStatus.map((s) => {
            const st = orderStatus(s.status);
            const pct = orderCount > 0 ? Math.round((s._count._all / orderCount) * 100) : 0;
            return (
              <div key={s.status} className="flex items-center gap-3">
                <div className="w-32"><Badge className={st.badge}>{st.label}</Badge></div>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-neutral-800">
                  <div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-16 text-right text-sm text-slate-500">{s._count._all} (%{pct})</span>
              </div>
            );
          })}
          {ordersByStatus.length === 0 && <p className="text-sm text-slate-400">Sipariş yok.</p>}
        </div>
      </div>

      <DashboardCharts monthlyFinance={monthlyFinance} capacityData={capacityData} />
    </div>
  );
}
