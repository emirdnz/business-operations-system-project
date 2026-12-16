"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { FINANCE_VIEW_ROLES, hasRole } from "@/lib/role-flags";
import { demoFilter, sharedScope, financialScopeWhere } from "@/lib/demo-scope";
import { moneyNum } from "@/lib/money";
import { isMachineRunning, isMachineDown, CLOSED_ORDER_STATUSES, ACTIVE_WORKORDER_STATUSES } from "@/lib/machine-status";
import { UNPAID_INVOICE_WHERE } from "@/lib/cari-balance";

function monthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  return { start, end };
}

export async function getDashboardCardDetails(cardId: string) {
  const session = await getSession();
  if (!session || !hasRole(session.role, FINANCE_VIEW_ROLES)) return { error: "Yetkisiz erişim" };

  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const finWhere = financialScopeWhere(session);
  const where = { isDemo: scope.isDemo, deletedAt: null as Date | null };
  const { start, end } = monthRange();
  const now = new Date();

  try {
    switch (cardId) {
      case "monthly_invoices": {
        const invoices = await prisma.invoice.findMany({
          where: { ...where, type: "SATIS", issueDate: { gte: start, lte: end }, status: { not: "IPTAL" } },
          select: { id: true, invoiceNo: true, issueDate: true, totalAmount: true, currency: true, customer: { select: { companyName: true } } },
          orderBy: { issueDate: "desc" },
          take: 50,
        });
        const mapped = invoices.map(inv => ({ ...inv, totalAmount: moneyNum(inv.totalAmount) }));
        return { type: "invoices", data: mapped };
      }
      case "open_due": {
        const invoices = await prisma.invoice.findMany({
          where: { ...where, type: "SATIS", dueDate: { gte: now }, ...UNPAID_INVOICE_WHERE },
          select: { id: true, invoiceNo: true, dueDate: true, totalAmount: true, currency: true, customer: { select: { companyName: true } }, payments: { where: { deletedAt: null }, select: { amount: true } } },
          orderBy: { dueDate: "asc" },
          take: 50,
        });
        const mapped = invoices.map(inv => {
          const paid = inv.payments.reduce((acc, p) => acc + moneyNum(p.amount), 0);
          return { id: inv.id, invoiceNo: inv.invoiceNo, dueDate: inv.dueDate, currency: inv.currency, customer: inv.customer, totalAmount: moneyNum(inv.totalAmount), balance: moneyNum(inv.totalAmount) - paid };
        }).filter(inv => inv.balance > 0);
        return { type: "balances", data: mapped };
      }
      case "overdue": {
        const invoices = await prisma.invoice.findMany({
          where: { ...where, type: "SATIS", dueDate: { lt: now }, ...UNPAID_INVOICE_WHERE },
          select: { id: true, invoiceNo: true, dueDate: true, totalAmount: true, currency: true, customer: { select: { companyName: true } }, payments: { where: { deletedAt: null }, select: { amount: true } } },
          orderBy: { dueDate: "asc" },
          take: 50,
        });
        const mapped = invoices.map(inv => {
          const paid = inv.payments.reduce((acc, p) => acc + moneyNum(p.amount), 0);
          return { id: inv.id, invoiceNo: inv.invoiceNo, dueDate: inv.dueDate, currency: inv.currency, customer: inv.customer, totalAmount: moneyNum(inv.totalAmount), balance: moneyNum(inv.totalAmount) - paid };
        }).filter(inv => inv.balance > 0);
        return { type: "balances", data: mapped };
      }
      case "tax_payments": {
        const taxes = await prisma.financialMovement.findMany({
          where: { ...finWhere, direction: "GIDER", category: { contains: "VERGI" }, date: { gte: start, lte: end } },
          select: { id: true, date: true, description: true, amount: true, currency: true },
          orderBy: { date: "desc" },
          take: 50,
        });
        const mapped = taxes.map(t => ({ ...t, amount: moneyNum(t.amount) }));
        return { type: "taxes", data: mapped };
      }
      case "active_customers": {
        const customers = await prisma.customer.findMany({
          where: { ...where, status: "AKTIF" },
          select: { id: true, companyName: true, phone: true, email: true },
          orderBy: { createdAt: "desc" },
          take: 50,
        });
        return { type: "customers", data: customers };
      }
      case "active_orders": {
        const orders = await prisma.order.findMany({
          where: { ...where, status: { notIn: [...CLOSED_ORDER_STATUSES] } },
          select: { id: true, orderNo: true, createdAt: true, status: true, totalAmount: true, currency: true, customer: { select: { companyName: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        });
        const mapped = orders.map(o => ({ ...o, totalAmount: moneyNum(o.totalAmount) }));
        return { type: "orders", data: mapped };
      }
      case "delivered_orders": {
        const orders = await prisma.order.findMany({
          where: { ...where, createdAt: { gte: start, lte: end }, status: "TESLIM" },
          select: { id: true, orderNo: true, deliveredDate: true, totalAmount: true, currency: true, customer: { select: { companyName: true } } },
          orderBy: { deliveredDate: "desc" },
          take: 50,
        });
        const mapped = orders.map(o => ({ ...o, totalAmount: moneyNum(o.totalAmount) }));
        return { type: "orders", data: mapped };
      }
      case "machine_status": {
        const machines = await prisma.machine.findMany({
          where: shared,
          select: { id: true, name: true, status: true, brand: true },
          orderBy: { status: "asc" },
        });
        return { type: "machines", data: machines };
      }
      default:
        return { error: "Bilinmeyen kart ID" };
    }
  } catch (error) {
    console.error(error);
    return { error: "Veri çekilirken hata oluştu" };
  }
}
