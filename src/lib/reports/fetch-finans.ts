import { prisma } from "@/lib/prisma";
import { finDirection, finMethod } from "@/lib/constants";
import { moneyNum } from "@/lib/money";
import { affectsCashOrBank } from "@/lib/finance-balance";
import { CIRO_EDILDI, KARSILIKSIZ } from "@/lib/cari-etki";
import { ekle, paraToplami } from "./para-toplam";
import type { ReportFilters, FinansRow, ReportResult, ReportSummary } from "./types";

function fmtDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("tr-TR");
}

export async function fetchFinans(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<FinansRow>> {
  const where: Record<string, unknown> = {
    isDemo,
    deletedAt: null,
  };

  if (filters.from || filters.to) {
    where.date = {
      ...(filters.from ? { gte: new Date(filters.from) } : {}),
      ...(filters.to ? { lte: new Date(filters.to + "T23:59:59") } : {}),
    };
  }
  if (filters.status) {
    where.direction = filters.status;
  }
  if (filters.q) {
    where.description = { contains: filters.q, mode: "insensitive" };
  }

  const items = await prisma.financialMovement.findMany({
    where,
    orderBy: { date: "desc" },
    take: 500,
  });

  const rows: FinansRow[] = items.map((m) => ({
    Tarih: fmtDate(m.date),
    Yön: finDirection(m.direction).label,
    YönKodu: m.direction,
    Tutar: moneyNum(m.amount),
    ParaBirimi: m.currency,
    Yöntem: finMethod(m.method).label,
    Kategori: m.category ?? "",
    Açıklama: m.description ?? "",
  }));

  const nakit = items.filter((m) => affectsCashOrBank(m) && !(m.invoiceId && !m.invoicePaymentId));
  const tryItems = nakit.filter((m) => m.currency === "TRY");
  const bekleyen = items.filter(
    (m) => m.currency === "TRY" && !m.settled && ["CEK", "SENET", "VADELI"].includes(m.method) && m.category !== KARSILIKSIZ && m.category !== CIRO_EDILDI,
  );
  const bekleyenToplam = (yon: string) => bekleyen.filter((m) => m.direction === yon).reduce((s, m) => s + moneyNum(m.amount), 0);
  const totalGelir = tryItems.filter((m) => m.direction === "GELIR").reduce((s, m) => s + moneyNum(m.amount), 0);
  const totalGider = tryItems.filter((m) => m.direction === "GIDER").reduce((s, m) => s + moneyNum(m.amount), 0);
  const net = totalGelir - totalGider;
  const dovizGelir = new Map<string, number>();
  const dovizGider = new Map<string, number>();
  for (const m of nakit) {
    if (m.currency !== "TRY") ekle(m.direction === "GELIR" ? dovizGelir : dovizGider, m.currency, moneyNum(m.amount));
  }

  const fmtNum = (n: number) =>
    new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);

  const summaries: ReportSummary[] = [
    { label: "Toplam Hareket", value: String(items.length) },
    { label: "Toplam Gelir (TRY)", value: fmtNum(totalGelir) },
    { label: "Toplam Gider (TRY)", value: fmtNum(totalGider) },
    { label: "Net Nakit (TRY)", value: fmtNum(net) },
    ...(bekleyen.length > 0
      ? [{ label: "Bekleyen çek/senet/vadeli (TRY)", value: `Giriş ${fmtNum(bekleyenToplam("GELIR"))} · Çıkış ${fmtNum(bekleyenToplam("GIDER"))}` }]
      : []),
    ...(dovizGelir.size > 0 ? [{ label: "Gelir (Döviz)", value: paraToplami(dovizGelir) }] : []),
    ...(dovizGider.size > 0 ? [{ label: "Gider (Döviz)", value: paraToplami(dovizGider) }] : []),
  ];

  const parts: string[] = [];
  if (filters.from) parts.push(`Başlangıç: ${new Date(filters.from).toLocaleDateString("tr-TR")}`);
  if (filters.to) parts.push(`Bitiş: ${new Date(filters.to).toLocaleDateString("tr-TR")}`);
  if (filters.status) parts.push(`Yön: ${finDirection(filters.status).label}`);
  if (filters.q) parts.push(`Arama: "${filters.q}"`);

  return {
    rows,
    summaries,
    title: "Finans Raporu",
    filterLabel: parts.length > 0 ? parts.join(" | ") : "Tüm kayıtlar",
  };
}
