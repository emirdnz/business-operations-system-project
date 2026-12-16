import Link from "next/link";
import { ArrowLeft, Truck, Clock, AlertTriangle, CheckCircle2, Target } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { orderStatus } from "@/lib/constants";
import { shippableQty } from "@/lib/delivery-logistics";
import { resolveLatestQtyRevision } from "@/lib/order-revision";
import {
  addExpenses,
  readExpenseAmounts,
  remainingExpenses,
  EMPTY_EXPENSES,
  type ExpenseAmounts,
} from "@/lib/export-expenses";
import DeliveryTabs from "./DeliveryTabs";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}
function toInputDate(d: Date | null) {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

export default async function TeslimatPage() {
  const session = await getSession();
  const scope = demoFilter(session);

  const [candidateOrders, deliveryNotes, allStats] = await Promise.all([
    prisma.order.findMany({
      where: {
        isDemo: scope.isDemo,
        deletedAt: null,
        status: { in: ["SEVK_BEKLIYOR", "KISMI_TESLIM", "KALITE"] },
      },
      orderBy: [{ dueDate: "asc" }],
      include: {
        customer: { select: { companyName: true, shippingAddress: true, address: true } },
        supplier: { select: { companyName: true, shippingAddress: true, address: true } },
        items: { include: { material: { select: { unit: true, category: true, currentStock: true } } } },
        _count: { select: { workOrders: true } },
        deliveryNotes: {
          where: { deletedAt: null, status: "ONAYLANDI" },
          select: { freightCostTry: true, insuranceCostTry: true, customsCostTry: true },
        },
      },
    }),
    prisma.deliveryNote.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null, status: "ONAYLANDI" },
      orderBy: { deliveredAt: "desc" },
      include: {
        order: {
          select: {
            orderNo: true,
            dueDate: true,
            customer: { select: { companyName: true } },
            supplier: { select: { companyName: true } },
          },
        },
        items: true,
      },
      take: 100,
    }),
    prisma.order.findMany({
      where: {
        isDemo: scope.isDemo,
        status: { in: ["SEVK_BEKLIYOR", "KISMI_TESLIM", "TESLIM"] },
      },
      select: { deliveredDate: true, dueDate: true, status: true },
    }),
  ]);

  const now = new Date();
  const pendingOrders = candidateOrders.filter((o) =>
    o.items.some(
      (item) => shippableQty(item) > 0 || item.quantity - item.quantityDelivered > 0.0001,
    ),
  );

  const active = allStats.filter((o) => ["SEVK_BEKLIYOR", "KISMI_TESLIM"].includes(o.status));
  const overdue = active.filter((o) => o.dueDate && o.dueDate < now);
  const delivered = allStats.filter((o) => o.status === "TESLIM");
  const onTime = delivered.filter((o) => !o.dueDate || (o.deliveredDate && o.deliveredDate <= o.dueDate));
  const otd = delivered.length > 0 ? Math.round((onTime.length / delivered.length) * 1000) / 10 : 0;

  const cards = [
    { label: "Açık Teslimat", value: String(pendingOrders.length), icon: Clock, color: "from-sky-500 to-blue-600" },
    { label: "Geciken", value: String(overdue.length), icon: AlertTriangle, color: "from-rose-500 to-red-600" },
    { label: "Teslim Edilen", value: String(deliveryNotes.length), icon: CheckCircle2, color: "from-emerald-500 to-green-600" },
    { label: "Zamanında (OTD)", value: `%${otd}`, icon: Target, color: "from-violet-500 to-purple-600" },
  ];

  const pendingRows = pendingOrders.map((o) => {
    const st = orderStatus(o.status);
    const isOverdue = !o.deliveredDate && o.dueDate && o.dueDate < now;
    const party = o.customer?.companyName ?? o.supplier?.companyName ?? "—";
    const hasWo = o._count.workOrders > 0;
    const totalShippable = o.items.reduce((s, i) => s + shippableQty(i), 0);
    const totalOrder = o.items.reduce((s, i) => s + i.quantity, 0);
    const totalDelivered = o.items.reduce((s, i) => s + i.quantityDelivered, 0);
    const totalRemaining = Math.max(0, totalOrder - totalDelivered);
    const awaitingQc = Math.max(0, totalRemaining - totalShippable);
    const isPartialReady = o.items.some((i) => i.quantityDelivered > 0) || totalShippable < totalOrder;
    const revision = resolveLatestQtyRevision(o.historyJson);
    const expenseEstimate = readExpenseAmounts(o);
    const expenseRecorded = o.deliveryNotes.reduce<ExpenseAmounts>(
      (acc, dn) => addExpenses(acc, readExpenseAmounts(dn)),
      { ...EMPTY_EXPENSES },
    );

    return {
      id: o.id,
      orderNo: o.orderNo,
      party,
      createdAt: fmtDate(o.createdAt),
      statusLabel: st.label,
      statusBadge: st.badge,
      isOverdue: !!isOverdue,
      hasWo,
      woCount: o._count.workOrders,
      dueDate: toInputDate(o.dueDate),
      dueDateDisplay: fmtDate(o.dueDate),
      isPartialReady,
      shippableSummary: `${totalShippable} / ${totalOrder} adet sevk edilebilir`,
      totalRemaining,
      totalDelivered,
      awaitingQc,
      revisionSummary: revision ? revision.summary : null,
      expenseEstimate,
      expenseRecorded,
      expenseSuggestion: remainingExpenses(expenseEstimate, expenseRecorded),
      deliveryAddress:
        o.customer?.shippingAddress ||
        o.supplier?.shippingAddress ||
        o.customer?.address ||
        o.supplier?.address ||
        "",
      items: o.items.map((item) => ({
        id: item.id,
        description: item.description,
        productCode: item.productCode,
        quantity: item.quantity,
        qcApprovedQty: item.qcApprovedQty,
        quantityDelivered: item.quantityDelivered,
        shippable: shippableQty(item),
        unit: item.material?.unit ?? "adet",
        materialId: item.materialId,
        productStockCategory: item.material?.category ?? null,
        productStockOnHand: item.material?.currentStock ?? null,
      })),
    };
  });

  const deliveredRows = deliveryNotes.map((dn) => {
    const party =
      dn.order.customer?.companyName ?? dn.order.supplier?.companyName ?? "—";
    const qtyTotal = dn.items.reduce((s, i) => s + i.quantityDelivered, 0);
    return {
      id: dn.id,
      orderId: dn.orderId,
      orderNo: dn.order.orderNo,
      party,
      deliveredDate: fmtDate(dn.deliveredAt),
      deliveryNo: dn.deliveryNo,
      dueDate: fmtDate(dn.order.dueDate),
      shippingCompany: dn.shippingCompany || "—",
      trackingNumber: dn.trackingNumber || "—",
      qtyTotal,
      itemCount: dn.items.length,
      invoiceId: dn.invoiceId,
      expenses: readExpenseAmounts(dn),
      canCancel: !dn.invoiceId && dn.status === "ONAYLANDI",
    };
  });

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 text-zinc-100">
          <Truck className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
            Teslimat & Lojistik
          </h1>
          <p className="text-sm text-slate-500">
            Kalite onaylı ürünler faturasız sevk edilebilir · irsaliye fişi ile stok düşümü
          </p>
        </div>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="erp-card rounded-2xl p-5">
              <div
                className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)]">{c.value}</p>
              <p className="text-sm text-slate-500">{c.label}</p>
            </div>
          );
        })}
      </section>

      <DeliveryTabs pendingRows={pendingRows} deliveredRows={deliveredRows} />
    </div>
  );
}
