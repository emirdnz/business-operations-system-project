import { prisma } from "@/lib/prisma";
import { gunAraligi } from "@/lib/gun-araligi";
import { materialCategory, movementType } from "@/lib/constants";
import type { StokRow, ReportFilters, ReportResult } from "./types";

const KAYNAK: Record<string, string> = {
  ACILIS: "Kart açılışı",
  MANUEL: "Elle giriş",
  SIPARIS: "Sipariş",
  SATINALMA: "Satın alma",
  SATIN_ALMA: "Satın alma",
  FIRE: "Fire",
  SAYIM: "Sayım",
  KALITE: "Kalite onayı",
  TESLIMAT: "Teslimat",
  TESLIMAT_IPTAL: "Teslimat iptali",
};

function birimToplami(m: Map<string, number>): string {
  if (m.size === 0) return "0";
  return [...m].map(([birim, n]) => `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n)} ${birim}`).join(" · ");
}

export async function fetchStokReport(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<StokRow>> {
  const where: any = { isDemo };

  const aralik = gunAraligi(filters.from, filters.to);
  if (aralik) where.date = { ...where.date, ...aralik };

  if (filters.status) {
    where.type = filters.status;
  }

  if (filters.q) {
    where.OR = [
      { material: { name: { contains: filters.q, mode: "insensitive" } } },
      { lotNo: { contains: filters.q, mode: "insensitive" } },
      { referenceId: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  const movements = await prisma.stockMovement.findMany({
    where,
    orderBy: { date: "desc" },
    include: {
      material: true,
      order: { select: { orderNo: true } },
      supplier: { select: { companyName: true } },
      customer: { select: { companyName: true } },
    },
  });

  const giris = new Map<string, number>();
  const cikis = new Map<string, number>();

  const rows: StokRow[] = movements.map((m) => {
    let ref = m.referenceType ? (KAYNAK[m.referenceType] ?? m.referenceType) : "-";
    if (m.orderId && m.order) ref = `Sipariş: ${m.order.orderNo}`;
    else if (m.supplierId && m.supplier) ref = `Tedarikçi: ${m.supplier.companyName}`;
    else if (m.customerId && m.customer) ref = `Müşteri: ${m.customer.companyName}`;

    const toplam = m.type === "GIRIS" ? giris : cikis;
    toplam.set(m.unit, (toplam.get(m.unit) ?? 0) + m.quantity);

    return {
      Malzeme: m.material.name,
      Kategori: materialCategory(m.material.category).label,
      Tip: movementType(m.type).label,
      Miktar: m.quantity,
      Birim: m.unit,
      LotNo: m.lotNo ?? "-",
      Tarih: m.date.toLocaleDateString("tr-TR"),
      Referans: ref,
    };
  });

  let filterLabel = "Tüm Stok Hareketleri";
  if (filters.from || filters.to) filterLabel = `${filters.from || "∞"} - ${filters.to || "∞"}`;

  return {
    rows,
    title: "Stok Hareketleri Raporu",
    filterLabel,
    summaries: [
      { label: "Toplam Giriş Miktarı", value: birimToplami(giris) },
      { label: "Toplam Çıkış Miktarı", value: birimToplami(cikis) },
      { label: "Hareket Sayısı", value: String(movements.length) },
    ],
  };
}
