import { prisma } from "@/lib/prisma";
import { workOrderStatus } from "@/lib/constants";
import type { ReportFilters, UretimRow, ReportResult, ReportSummary } from "./types";

function fmtDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("tr-TR");
}

export async function fetchUretim(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<UretimRow>> {
  const where: Record<string, unknown> = {
    order: { isDemo, deletedAt: null },
  };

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
    where.workOrderNo = { contains: filters.q, mode: "insensitive" };
  }

  const items = await prisma.workOrder.findMany({
    where,
    include: {
      order: { select: { orderNo: true } },
      steps: { select: { status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const rows: UretimRow[] = items.map((w) => {
    const totalSteps = w.steps.length;
    const completedSteps = w.steps.filter((s) => s.status === "TAMAMLANDI").length;
    return {
      İşEmriNo: w.workOrderNo,
      SiparişNo: w.order.orderNo,
      Durum: workOrderStatus(w.status).label,
      DurumKodu: w.status,
      PlanlananBaşlangıç: fmtDate(w.plannedStart),
      PlanlananBitiş: fmtDate(w.plannedEnd),
      TamamlananAdım: completedSteps,
      ToplamAdım: totalSteps,
    };
  });

  const bekliyor = items.filter((w) => w.status === "BEKLIYOR").length;
  const uretimde = items.filter((w) => w.status === "URETIMDE").length;
  const tamamlandi = items.filter((w) => w.status === "TAMAMLANDI").length;
  const iptal = items.filter((w) => w.status === "IPTAL").length;

  let qcTotal = 0;
  let qcReject = 0;
  try {
    qcTotal = await prisma.qualityCheck.count({ where: { order: { isDemo } } });
    qcReject = await prisma.qualityCheck.count({ where: { order: { isDemo }, result: "RED" } });
  } catch { }
  const fireRate = qcTotal > 0 ? (Math.round((qcReject / qcTotal) * 1000) / 10).toFixed(1) : "—";

  let machineRunning = 0;
  let machineBroken = 0;
  let machineTotal = 0;
  try {
    const machines = await prisma.machine.findMany({ where: { isDemo }, select: { status: true } });
    machineTotal = machines.length;
    machineRunning = machines.filter((m) => m.status === "CALISIYOR").length;
    machineBroken = machines.filter((m) => m.status === "ARIZALI" || m.status === "BAKIMDA").length;
  } catch { }

  const summaries: ReportSummary[] = [
    { label: "Toplam İş Emri", value: String(items.length) },
    { label: "Bekliyor", value: String(bekliyor) },
    { label: "Üretimde", value: String(uretimde) },
    { label: "Tamamlandı", value: String(tamamlandi) },
    ...(iptal > 0 ? [{ label: "İptal", value: String(iptal) }] : []),
    { label: "Fire Oranı", value: fireRate === "—" ? "Veri yok" : `%${fireRate}` },
    ...(machineTotal > 0
      ? [{ label: "Makine Durumu", value: `${machineRunning} çalışıyor / ${machineBroken} arıza / ${machineTotal} toplam` }]
      : []),
  ];

  const parts: string[] = [];
  if (filters.from) parts.push(`Başlangıç: ${new Date(filters.from).toLocaleDateString("tr-TR")}`);
  if (filters.to) parts.push(`Bitiş: ${new Date(filters.to).toLocaleDateString("tr-TR")}`);
  if (filters.status) parts.push(`Durum: ${workOrderStatus(filters.status).label}`);
  if (filters.q) parts.push(`Arama: "${filters.q}"`);

  return {
    rows,
    summaries,
    title: "Üretim Raporu",
    filterLabel: parts.length > 0 ? parts.join(" | ") : "Tüm kayıtlar",
  };
}
