import { prisma } from "@/lib/prisma";
import { quoteStatus } from "@/lib/constants";
import { moneyNum } from "@/lib/money";
import { quotePartyName } from "@/lib/quote-party";
import { ekle, paraToplami } from "./para-toplam";
import type { ReportFilters, TeklifRow, ReportResult, ReportSummary } from "./types";

function fmtDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("tr-TR");
}

export async function fetchTeklif(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<TeklifRow>> {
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
    where.quoteNo = { contains: filters.q, mode: "insensitive" };
  }

  const items = await prisma.quote.findMany({
    where,
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const rows: TeklifRow[] = items.map((q) => ({
    TeklifNo: q.quoteNo,
    Cari: quotePartyName(q),
    Durum: quoteStatus(q.status).label,
    DurumKodu: q.status,
    Tutar: moneyNum(q.totalAmount),
    ParaBirimi: q.currency,
    VadeGün: q.paymentTermDays ?? 0,
    GeçerlilikTarihi: fmtDate(q.validUntil),
    OluşturmaTarihi: fmtDate(q.createdAt),
  }));

  const kabul = items.filter((q) => q.status === "KABUL").length;
  const red = items.filter((q) => q.status === "RED").length;
  const taslak = items.filter((q) => q.status === "TASLAK").length;
  const gonderildi = items.filter((q) => q.status === "GONDERILDI").length;
  const decided = kabul + red;
  const winRate = decided > 0 ? Math.round((kabul / decided) * 1000) / 10 : null;

  const tryItems = items.filter((q) => q.currency === "TRY");
  const totalTRY = tryItems.reduce((s, q) => s + moneyNum(q.totalAmount), 0);
  const avg = tryItems.length > 0 ? totalTRY / tryItems.length : 0;
  const doviz = new Map<string, number>();
  for (const q of items) if (q.currency !== "TRY") ekle(doviz, q.currency, moneyNum(q.totalAmount));
  const fmtNum = (n: number) =>
    new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);

  const summaries: ReportSummary[] = [
    { label: "Toplam Teklif", value: String(items.length) },
    { label: "Onaylandı", value: String(kabul) },
    { label: "Kaybedildi", value: String(red) },
    { label: "Taslak", value: String(taslak) },
    { label: "Gönderildi", value: String(gonderildi) },
    ...(winRate !== null ? [{ label: "Kazanma Oranı", value: `%${winRate}` }] : []),
    ...(totalTRY > 0 ? [{ label: "Toplam Tutar (TRY)", value: fmtNum(totalTRY) }] : []),
    ...(doviz.size > 0 ? [{ label: "Toplam Tutar (Döviz)", value: paraToplami(doviz) }] : []),
    ...(avg > 0 ? [{ label: "Ortalama Teklif (TRY)", value: fmtNum(avg) }] : []),
  ];

  const parts: string[] = [];
  if (filters.from) parts.push(`Başlangıç: ${new Date(filters.from).toLocaleDateString("tr-TR")}`);
  if (filters.to) parts.push(`Bitiş: ${new Date(filters.to).toLocaleDateString("tr-TR")}`);
  if (filters.status) parts.push(`Durum: ${quoteStatus(filters.status).label}`);
  if (filters.q) parts.push(`Arama: "${filters.q}"`);

  return {
    rows,
    summaries,
    title: "Teklif Raporu",
    filterLabel: parts.length > 0 ? parts.join(" | ") : "Tüm kayıtlar",
    hideBankAccounts: true,
  };
}
