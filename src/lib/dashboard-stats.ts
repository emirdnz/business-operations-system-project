import { prisma } from "@/lib/prisma";
import { moneyNum } from "@/lib/money";
import { isMachineDown, isMachineRunning, CLOSED_ORDER_STATUSES } from "@/lib/machine-status";
import { UNPAID_INVOICE_WHERE } from "@/lib/cari-balance";
import type { financialScopeWhere, sharedScope } from "@/lib/demo-scope";
import { fmtMultiCurrency } from "@/lib/format";

function monthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  return { start, end, label: start.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) };
}

function sumByCurrency(
  rows: { currency: string; totalAmount: Parameters<typeof moneyNum>[0] }[],
): Record<string, number> {
  const out: Record<string, number> = { TRY: 0, USD: 0, EUR: 0 };
  for (const r of rows) {
    out[r.currency] = (out[r.currency] ?? 0) + moneyNum(r.totalAmount);
  }
  return out;
}

function sumInvoiceBalances(
  invoices: { currency: string; totalAmount: Parameters<typeof moneyNum>[0]; payments: { amount: Parameters<typeof moneyNum>[0] }[] }[],
): Record<string, number> {
  const out: Record<string, number> = { TRY: 0, USD: 0, EUR: 0 };
  for (const inv of invoices) {
    const total = moneyNum(inv.totalAmount);
    const paid = inv.payments.reduce((acc, p) => acc + moneyNum(p.amount), 0);
    const balance = total - paid;
    if (balance > 0) {
      out[inv.currency] = (out[inv.currency] ?? 0) + balance;
    }
  }
  return out;
}

export async function getDashboardKpis(
  scope: { isDemo: boolean },
  shared: ReturnType<typeof sharedScope>,
  finWhere: ReturnType<typeof financialScopeWhere>,
) {
  const { start, end, label } = monthRange();
  const now = new Date();
  const where = { isDemo: scope.isDemo, deletedAt: null as Date | null };
  const monthWhere = { ...where, createdAt: { gte: start, lte: end } };

  const [
    monthInvoices,
    activeCustomers,
    openOrders,
    newOrdersMonth,
    deliveredMonth,
    machines,
    overdueInvoices,
    openDueInvoices,
    taxMovements,
  ] = await Promise.all([
    prisma.invoice.findMany({
      where: { ...where, type: "SATIS", issueDate: { gte: start, lte: end }, status: { not: "IPTAL" } },
      select: { currency: true, totalAmount: true },
    }),
    prisma.customer.count({ where: { ...where, status: "AKTIF" } }),
    prisma.order.count({
      where: { ...where, status: { notIn: [...CLOSED_ORDER_STATUSES] } },
    }),
    prisma.order.count({ where: monthWhere }),
    prisma.order.count({ where: { ...monthWhere, status: "TESLIM" } }),
    prisma.machine.findMany({ where: shared, select: { status: true } }),
    prisma.invoice.findMany({
      where: {
        ...where,
        type: "SATIS",
        dueDate: { lt: now },
        ...UNPAID_INVOICE_WHERE,
      },
      select: { currency: true, totalAmount: true, payments: { where: { deletedAt: null }, select: { amount: true } } },
    }),
    prisma.invoice.findMany({
      where: {
        ...where,
        type: "SATIS",
        dueDate: { gte: now },
        ...UNPAID_INVOICE_WHERE,
      },
      select: { currency: true, totalAmount: true, payments: { where: { deletedAt: null }, select: { amount: true } } },
    }),
    prisma.financialMovement.findMany({
      where: {
        ...finWhere,
        direction: "GIDER",
        category: { contains: "VERGI" },
        date: { gte: start, lte: end },
      },
      select: { currency: true, amount: true },
    }),
  ]);

  const sixMonthsAgoStart = new Date(now.getFullYear(), now.getMonth() - 6, 1);
  const [chartInvoices, chartOrders] = await Promise.all([
    prisma.invoice.findMany({
      where: { ...where, type: "SATIS", issueDate: { gte: sixMonthsAgoStart }, status: { not: "IPTAL" } },
      select: { issueDate: true, totalAmount: true, currency: true },
    }),
    prisma.order.findMany({
      where: { ...where, createdAt: { gte: sixMonthsAgoStart } },
      select: { createdAt: true },
    }),
  ]);

  const monthNames = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (6 - i), 1);
    return {
      monthKey: `${d.getFullYear()}-${d.getMonth()}`,
      name: monthNames[d.getMonth()],
      revenue: 0,
      orders: 0,
    };
  });

  for (const inv of chartInvoices) {
    if (inv.currency !== "TRY") continue;
    const key = `${inv.issueDate.getFullYear()}-${inv.issueDate.getMonth()}`;
    const m = chartData.find((c) => c.monthKey === key);
    if (m) m.revenue += moneyNum(inv.totalAmount);
  }

  for (const ord of chartOrders) {
    const key = `${ord.createdAt.getFullYear()}-${ord.createdAt.getMonth()}`;
    const m = chartData.find((c) => c.monthKey === key);
    if (m) m.orders += 1;
  }

  const machineRunning = machines.filter((m) => isMachineRunning(m.status)).length;
  const machineDown = machines.filter((m) => isMachineDown(m.status)).length;
  const machineTotal = machines.length;

  return {
    monthLabel: label,
    cards: [
      { id: "monthly_invoices", label: "Aylık Kesilen Fatura", value: fmtMultiCurrency(sumByCurrency(monthInvoices)), sub: label },
      { id: "open_due", label: "Vadesi Dolmamış Alacak", value: fmtMultiCurrency(sumInvoiceBalances(openDueInvoices)), sub: "Açık faturalar" },
      { id: "overdue", label: "Vadesi Geçmiş Alacak", value: fmtMultiCurrency(sumInvoiceBalances(overdueInvoices)), sub: "Geciken" },
      { id: "tax_payments", label: "Vergi Ödemeleri", value: fmtMultiCurrency(sumByCurrency(taxMovements.map((t) => ({ currency: t.currency, totalAmount: t.amount })))), sub: "Bu ay" },
      { id: "active_customers", label: "Aktif Müşteri", value: String(activeCustomers), sub: "CRM" },
      { id: "active_orders", label: "Açık Sipariş", value: String(openOrders), sub: `${newOrdersMonth} yeni bu ay` },
      { id: "delivered_orders", label: "Teslim Edilen Sipariş", value: String(deliveredMonth), sub: label },
      {
        id: "machine_status",
        label: "Makine Durumu",
        value: machineTotal === 0 ? "0" : `${machineRunning} / ${machineTotal}`,
        sub: machineTotal === 0 ? "Kayıt yok" : `${machineRunning} aktif · ${machineDown} arıza/bakım`,
      },
    ],
    chartData,
  };
}

export { fmtMultiCurrency };
