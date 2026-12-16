import { prisma } from "@/lib/prisma";
import { orderStatus, orderPriority, CURRENCY_CODES } from "@/lib/constants";
import { moneyNum } from "@/lib/money";
import { orderPartyName } from "@/lib/order-party";
import type { ReportFilters, SiparisRow, ReportResult, ReportSummary } from "./types";

function fmtDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("tr-TR");
}

export async function fetchSiparis(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<SiparisRow>> {
  const where: Record<string, unknown> = { isDemo, deletedAt: null };

  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: new Date(filters.from) } : {}),
      ...(filters.to ? { lte: new Date(filters.to + "T23:59:59") } : {}),
    };
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.q) {
    where.orderNo = { contains: filters.q, mode: "insensitive" };
  }

  const items = await prisma.order.findMany({
    where,
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const rows: SiparisRow[] = items.map((o) => ({
    SiparişNo: o.orderNo,
    MüşteriTedarikçi: orderPartyName(o),
    Öncelik: orderPriority(o.priority ?? "NORMAL").label,
    Tutar: moneyNum(o.totalAmount),
    ParaBirimi: o.currency,
    OluşturmaTarihi: fmtDate(o.createdAt),
    Termin: fmtDate(o.dueDate),
    Durum: orderStatus(o.status).label,
    DurumKodu: o.status,
  }));

  const statusGroups = new Map<string, number>();
  const totals = new Map<string, number>();

  for (const o of items) {
    const key = orderStatus(o.status).label;
    statusGroups.set(key, (statusGroups.get(key) ?? 0) + 1);
    const cur = o.currency || "TRY";
    totals.set(cur, (totals.get(cur) ?? 0) + moneyNum(o.totalAmount));
  }

  const rank = (c: string) => {
    const i = (CURRENCY_CODES as readonly string[]).indexOf(c);
    return i === -1 ? 99 : i;
  };
  const fmtNum = (n: number, cur: string) => {
    try {
      return new Intl.NumberFormat("tr-TR", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
    } catch {
      return `${n.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ${cur}`;
    }
  };

  const summaries: ReportSummary[] = [
    { label: "Toplam Sipariş", value: String(items.length) },
    ...[...statusGroups.entries()].map(([k, v]) => ({ label: k, value: String(v) })),
    ...[...totals.entries()]
      .filter(([, v]) => v > 0)
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([c, v]) => ({ label: `Toplam Tutar (${c})`, value: fmtNum(v, c) })),
  ];

  const parts: string[] = [];
  if (filters.from) parts.push(`Başlangıç: ${new Date(filters.from).toLocaleDateString("tr-TR")}`);
  if (filters.to) parts.push(`Bitiş: ${new Date(filters.to).toLocaleDateString("tr-TR")}`);
  if (filters.status) parts.push(`Durum: ${orderStatus(filters.status).label}`);
  if (filters.q) parts.push(`Arama: "${filters.q}"`);

  return {
    rows,
    summaries,
    title: "Sipariş Raporu",
    filterLabel: parts.length > 0 ? parts.join(" | ") : "Tüm kayıtlar",
    hideBankAccounts: true,
  };
}
