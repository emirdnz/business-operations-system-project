import { prisma } from "@/lib/prisma";
import { moneyNum, type MoneyInput } from "@/lib/money";
import { OPEN_INVOICE_WHERE } from "@/lib/cari-balance";
import { CIRO_EDILDI, KARSILIKSIZ } from "@/lib/cari-etki";
import { faturaTipEtiketi, musteriTarafi, odemeYonu } from "@/lib/fatura-yonu";

export type VadeTimelineSource = "FATURA" | "FINANS";

export type VadeTimelineItem = {
  id: string;
  source: VadeTimelineSource;
  direction: "GELIR" | "GIDER";
  dueDate: Date;
  amount: number;
  currency: string;
  partyName: string | null;
  description: string;
  settled: boolean;
  referenceNo?: string;
  method?: string;
  invoiceId?: string;
  movementId?: string;
};

function invoiceRemaining(totalAmount: MoneyInput, payments: { amount: MoneyInput }[]): number {
  const paid = payments.reduce((s, p) => s + moneyNum(p.amount), 0);
  return Math.max(0, moneyNum(totalAmount) - paid);
}

export async function getVadeTimeline(isDemo: boolean): Promise<VadeTimelineItem[]> {
  const [openInvoices, vadeMovements] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        isDemo,
        deletedAt: null,
        ...OPEN_INVOICE_WHERE,
      },
      include: {
        payments: { where: { deletedAt: null } },
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.financialMovement.findMany({
      where: {
        isDemo,
        deletedAt: null,
        settled: false,
        dueDate: { not: null },
        OR: [{ category: null }, { category: { notIn: ["FATURA_ODEME", CIRO_EDILDI, KARSILIKSIZ] } }],
        NOT: { invoiceId: { not: null }, invoicePaymentId: null },
      },
      include: {
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
      },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  const items: VadeTimelineItem[] = [];

  for (const inv of openInvoices) {
    const remaining = invoiceRemaining(inv.totalAmount, inv.payments);
    if (remaining < 0.01) continue;

    const isSales = musteriTarafi(inv);
    items.push({
      id: `inv-${inv.id}`,
      source: "FATURA",
      direction: odemeYonu(inv),
      dueDate: inv.dueDate,
      amount: remaining,
      currency: inv.currency,
      partyName: isSales ? inv.customer?.companyName ?? null : inv.supplier?.companyName ?? null,
      description: `${faturaTipEtiketi(inv)} faturası`,
      settled: false,
      referenceNo: inv.invoiceNo,
      invoiceId: inv.id,
    });
  }

  for (const m of vadeMovements) {
    items.push({
      id: `mov-${m.id}`,
      source: "FINANS",
      direction: m.direction as "GELIR" | "GIDER",
      dueDate: m.dueDate!,
      amount: moneyNum(m.amount),
      currency: m.currency,
      partyName: m.customer?.companyName ?? m.supplier?.companyName ?? null,
      description: m.description ?? m.category ?? "Vadeli hareket",
      settled: m.settled,
      method: m.method,
      movementId: m.id,
    });
  }

  items.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  return items;
}

export type VadeSummary = {
  overdueCount: number;
  overdueAmount: number;
  upcomingCount: number;
  upcomingAmount: number;
  items: VadeTimelineItem[];
};

export async function getVadeSummary(isDemo: boolean): Promise<VadeSummary> {
  const items = await getVadeTimeline(isDemo);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  let overdueCount = 0;
  let overdueAmount = 0;
  let upcomingCount = 0;
  let upcomingAmount = 0;

  for (const item of items) {
    const due = new Date(item.dueDate.getFullYear(), item.dueDate.getMonth(), item.dueDate.getDate());
    if (due < startOfToday) {
      overdueCount += 1;
      overdueAmount += item.amount;
    } else {
      upcomingCount += 1;
      upcomingAmount += item.amount;
    }
  }

  return { overdueCount, overdueAmount, upcomingCount, upcomingAmount, items };
}
