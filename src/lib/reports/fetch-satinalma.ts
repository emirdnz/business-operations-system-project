import { prisma } from "@/lib/prisma";
import { gunAraligi } from "@/lib/gun-araligi";
import { ekle, paraToplami } from "./para-toplam";
import type { SatinalmaRow, ReportFilters, ReportResult } from "./types";
import { orderStatus } from "@/lib/constants";
import { moneyNum } from "@/lib/money";

export async function fetchSatinalmaReport(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<SatinalmaRow>> {
  const where: any = { isDemo, partyType: "TEDARIKCI" };

  const aralik = gunAraligi(filters.from, filters.to);
  if (aralik) where.createdAt = { ...where.createdAt, ...aralik };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.q) {
    where.OR = [
      { orderNo: { contains: filters.q, mode: "insensitive" } },
      { supplier: { companyName: { contains: filters.q, mode: "insensitive" } } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      supplier: { select: { companyName: true } },
    },
  });

  const tutar = new Map<string, number>();
  let geciken = 0;

  const rows: SatinalmaRow[] = orders.map((o) => {
    const st = orderStatus(o.status);
    
    if (o.status !== "IPTAL") ekle(tutar, o.currency, Number(o.totalAmount));

    if (o.dueDate && o.status !== "TESLIM" && o.status !== "IPTAL") {
      if (new Date(o.dueDate) < new Date()) {
        geciken++;
      }
    }

    return {
      SiparişNo: o.orderNo,
      Tedarikçi: o.supplier?.companyName ?? "Bilinmeyen Tedarikçi",
      Durum: st.label,
      DurumKodu: o.status,
      Tutar: Number(o.totalAmount),
      ParaBirimi: o.currency,
      OluşturmaTarihi: o.createdAt.toLocaleDateString("tr-TR"),
      Termin: o.dueDate ? o.dueDate.toLocaleDateString("tr-TR") : "Belirtilmedi",
    };
  });

  let filterLabel = "Tüm Satın Alma Siparişleri";
  if (filters.from || filters.to) filterLabel = `${filters.from || "∞"} - ${filters.to || "∞"}`;

  return {
    rows,
    title: "Satın Alma Raporu",
    filterLabel,
    summaries: [
      { label: "Toplam Tutar (İptal Hariç)", value: paraToplami(tutar) },
      { label: "Geciken Siparişler", value: String(geciken) },
      { label: "Sipariş Sayısı", value: String(orders.length) },
    ],
  };
}
