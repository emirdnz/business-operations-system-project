import { prisma } from "@/lib/prisma";
import { gunAraligi } from "@/lib/gun-araligi";
import type { KaliteRow, ReportFilters, ReportResult } from "./types";

export async function fetchKaliteReport(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<KaliteRow>> {
  const where: any = { isDemo };

  const aralik = gunAraligi(filters.from, filters.to);
  if (aralik) where.date = { ...where.date, ...aralik };

  if (filters.status) {
    where.result = filters.status;
  }

  if (filters.q) {
    where.OR = [
      { qualityNo: { contains: filters.q, mode: "insensitive" } },
      { workOrder: { workOrderNo: { contains: filters.q, mode: "insensitive" } } },
      { order: { orderNo: { contains: filters.q, mode: "insensitive" } } },
      { inspector: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  const checks = await prisma.qualityCheck.findMany({
    where,
    orderBy: { date: "desc" },
    include: {
      workOrder: { select: { workOrderNo: true } },
      order: { select: { orderNo: true } },
    },
  });

  let totalFire = 0;
  let gecenler = 0;
  let kalanlar = 0;

  const rows: KaliteRow[] = checks.map((c) => {
    let ref = "-";
    if (c.workOrder) ref = `İş Emri: ${c.workOrder.workOrderNo}`;
    else if (c.order) ref = `Sipariş: ${c.order.orderNo}`;

    totalFire += c.scrapCount;
    if (c.result === "GECTI") gecenler++;
    else kalanlar++;

    return {
      KaliteNo: c.qualityNo ?? "-",
      İşEmriSipariş: ref,
      Sonuç: c.result,
      Fire: c.scrapCount,
      HataTürü: c.defectType ?? "-",
      Kontrolör: c.inspector ?? "-",
      Tarih: c.date.toLocaleDateString("tr-TR"),
    };
  });

  let filterLabel = "Tüm Kalite Kontroller";
  if (filters.from || filters.to) filterLabel = `${filters.from || "∞"} - ${filters.to || "∞"}`;

  return {
    rows,
    title: "Kalite Kontrol Raporu",
    filterLabel,
    summaries: [
      { label: "Toplam Fire (Adet)", value: String(totalFire) },
      { label: "Geçen Kontrol Sayısı", value: String(gecenler) },
      { label: "Kalan/Hatalı Kontrol Sayısı", value: String(kalanlar) },
    ],
  };
}
