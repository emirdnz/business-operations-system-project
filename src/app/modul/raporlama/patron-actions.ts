"use server";

import { prisma } from "@/lib/prisma";
import { getVadeTimeline } from "@/lib/vade-dashboard";
import { requirePageAccess } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { moneyNum } from "@/lib/money";

const PATRON_ROLES = FINANCE_ROLES;

const PROFIT_ORDER_STATUSES = ["URETIMDE", "TAMAMLANDI", "TESLIM"] as const;

export type AgingBucketKey = "overdue" | "d0_30" | "d30_60" | "d60plus";

export type AgingBucket = {
  key: AgingBucketKey;
  label: string;
  count: number;
  amount: number;
};

export type AgingSide = {
  label: string;
  buckets: AgingBucket[];
  totalAmount: number;
  totalCount: number;
  foreign: Record<string, number>;
};

export type AgingReport = {
  asOf: string;
  receivables: AgingSide;
  payables: AgingSide;
  netExposure: number;
};

export type OrderProfitabilityRow = {
  orderId: string;
  orderNo: string;
  status: string;
  customerName: string | null;
  revenue: number;
  materialCost: number;
  externalCost: number;
  totalCost: number;
  netProfit: number;
  marginPct: number;
  currency: string;
};

export type OrdersProfitabilityReport = {
  rows: OrderProfitabilityRow[];
  totals: {
    revenue: number;
    materialCost: number;
    externalCost: number;
    netProfit: number;
    avgMarginPct: number;
  };
};

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

function emptyBuckets(): AgingBucket[] {
  return [
    { key: "overdue", label: "Vadesi Geçenler", count: 0, amount: 0 },
    { key: "d0_30", label: "0–30 Gün", count: 0, amount: 0 },
    { key: "d30_60", label: "30–60 Gün", count: 0, amount: 0 },
    { key: "d60plus", label: "60+ Gün", count: 0, amount: 0 },
  ];
}

function classifyBucket(due: Date, today: Date): AgingBucketKey {
  const d = startOfDay(due);
  if (d < today) return "overdue";
  if (d < addDays(today, 30)) return "d0_30";
  if (d < addDays(today, 60)) return "d30_60";
  return "d60plus";
}

function pushToSide(side: AgingSide, key: AgingBucketKey, amount: number) {
  const bucket = side.buckets.find((b) => b.key === key)!;
  bucket.count += 1;
  bucket.amount += amount;
  side.totalCount += 1;
  side.totalAmount += amount;
}

export async function getAgingReport(): Promise<AgingReport> {
  const { scope } = await requirePageAccess([...PATRON_ROLES]);
  const today = startOfDay(new Date());

  const items = await getVadeTimeline(scope.isDemo);

  const receivables: AgingSide = {
    label: "Alacaklar (Müşteri)",
    buckets: emptyBuckets(),
    totalAmount: 0,
    totalCount: 0,
    foreign: {},
  };
  const payables: AgingSide = {
    label: "Borçlar (Tedarikçi)",
    buckets: emptyBuckets(),
    totalAmount: 0,
    totalCount: 0,
    foreign: {},
  };

  for (const m of items) {
    if (m.amount <= 0) continue;
    const side = m.direction === "GELIR" ? receivables : payables;
    if (m.currency !== "TRY") {
      side.foreign[m.currency] = (side.foreign[m.currency] ?? 0) + m.amount;
      continue;
    }
    pushToSide(side, classifyBucket(m.dueDate, today), m.amount);
  }

  return {
    asOf: today.toISOString(),
    receivables,
    payables,
    netExposure: receivables.totalAmount - payables.totalAmount,
  };
}

export async function getOrdersProfitabilityReport(): Promise<OrdersProfitabilityReport> {
  const { session, scope } = await requirePageAccess([...PATRON_ROLES]);

  const orders = await prisma.order.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: { in: [...PROFIT_ORDER_STATUSES] },
    },
    select: {
      id: true,
      orderNo: true,
      status: true,
      totalAmount: true,
      currency: true,
      customer: { select: { companyName: true } },
      stockMovements: {
        where: {
          isDemo: scope.isDemo,
          deletedAt: null,
          type: "CIKIS",
        },
        select: { quantity: true, unitPrice: true },
      },
      invoices: {
        where: {
          isDemo: scope.isDemo,
          deletedAt: null,
          type: { in: ["ALIS", "FASON_TEVKIFAT"] },
        },
        select: { netTotal: true, totalAmount: true, subtotal: true },
      },
    },
  });

  const rows: OrderProfitabilityRow[] = orders.map((o) => {
    const revenue = moneyNum(o.totalAmount);
    const materialCost = o.stockMovements.reduce((sum, sm) => {
      return sum + Math.abs(sm.quantity) * moneyNum(sm.unitPrice);
    }, 0);
    const externalCost = o.invoices.reduce((sum, inv) => {
      const net = moneyNum(inv.netTotal);
      if (net > 0) return sum + net;
      const sub = moneyNum(inv.subtotal);
      if (sub > 0) return sum + sub;
      return sum + moneyNum(inv.totalAmount);
    }, 0);
    const totalCost = materialCost + externalCost;
    const netProfit = revenue - totalCost;
    const marginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return {
      orderId: o.id,
      orderNo: o.orderNo,
      status: o.status,
      customerName: o.customer?.companyName ?? null,
      revenue,
      materialCost,
      externalCost,
      totalCost,
      netProfit,
      marginPct,
      currency: o.currency || "TRY",
    };
  });

  rows.sort((a, b) => b.netProfit - a.netProfit);

  const totals = rows.reduce(
    (acc, r) => {
      acc.revenue += r.revenue;
      acc.materialCost += r.materialCost;
      acc.externalCost += r.externalCost;
      acc.netProfit += r.netProfit;
      return acc;
    },
    { revenue: 0, materialCost: 0, externalCost: 0, netProfit: 0, avgMarginPct: 0 },
  );
  totals.avgMarginPct = totals.revenue > 0 ? (totals.netProfit / totals.revenue) * 100 : 0;

  return { rows, totals };
}
