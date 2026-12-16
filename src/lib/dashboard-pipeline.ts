import { prisma } from "@/lib/prisma";
import { moneyNum } from "@/lib/money";
import { CLOSED_ORDER_STATUSES } from "@/lib/machine-status";
import { orderStatus } from "@/lib/constants";

export type PipelineOrder = {
  id: string;
  orderNo: string;
  customerName: string;
  dueDate: Date | null;
  overdue: boolean;
  href: string;
};

export type PipelineStage = {
  id: string;
  label: string;
  count: number;
  orders: PipelineOrder[];
  allOrders: PipelineOrder[];
};

export type BillingQueueItem = {
  id: string;
  deliveryNo: string;
  customerName: string;
  orderNo: string;
  deliveredAt: Date;
  href: string;
};

const STAGE_DEFS: { id: string; label: string; statuses: string[] }[] = [
  { id: "ALINDI", label: "Alındı", statuses: ["ALINDI"] },
  { id: "URETIMDE", label: "Üretimde", statuses: ["URETIMDE"] },
  { id: "KALITE", label: "Kalite", statuses: ["KALITE"] },
  { id: "SEVK", label: "Sevk", statuses: ["SEVK_BEKLIYOR", "SEVK_HAZIR", "KISMI_TESLIM"] },
  { id: "FATURA", label: "Fatura", statuses: ["FATURA_BEKLIYOR", "TAMAMLANDI"] },
];

export async function getProductionPipeline(isDemo: boolean): Promise<PipelineStage[]> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const orders = await prisma.order.findMany({
    where: {
      isDemo,
      deletedAt: null,
      status: { notIn: [...CLOSED_ORDER_STATUSES] },
    },
    include: { customer: { select: { companyName: true } } },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    take: 200,
  });

  return STAGE_DEFS.map((stage) => {
    const stageOrders: PipelineOrder[] = orders
      .filter((o) => stage.statuses.includes(o.status))
      .map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        customerName: o.customer?.companyName ?? "—",
        dueDate: o.dueDate,
        overdue: Boolean(o.dueDate && o.dueDate < startOfToday),
        href: "/modul/siparis",
      }));
    return {
      id: stage.id,
      label: stage.label,
      count: stageOrders.length,
      orders: stageOrders.slice(0, 4),
      allOrders: stageOrders,
    };
  });
}

export async function getBillingQueue(isDemo: boolean, limit = 8): Promise<BillingQueueItem[]> {
  const notes = await prisma.deliveryNote.findMany({
    where: {
      isDemo,
      deletedAt: null,
      status: "ONAYLANDI",
      invoiceId: null,
    },
    include: {
      order: {
        include: { customer: { select: { companyName: true } } },
      },
    },
    orderBy: { deliveredAt: "desc" },
    take: limit,
  });

  return notes.map((n) => ({
    id: n.id,
    deliveryNo: n.deliveryNo,
    customerName: n.order.customer?.companyName ?? "—",
    orderNo: n.order.orderNo,
    deliveredAt: n.deliveredAt,
    href: "/modul/fatura",
  }));
}

export async function getPipelineSummary(isDemo: boolean) {
  const grouped = await prisma.order.groupBy({
    by: ["status"],
    where: { isDemo, deletedAt: null, status: { notIn: [...CLOSED_ORDER_STATUSES] } },
    _count: { _all: true },
  });

  const totalOpen = grouped.reduce((s, g) => s + g._count._all, 0);
  const byStatus = Object.fromEntries(
    grouped.map((g) => [g.status, { count: g._count._all, label: orderStatus(g.status).label }]),
  );

  return { totalOpen, byStatus };
}
