import { prisma } from "@/lib/prisma";
import { gunAraligi } from "@/lib/gun-araligi";
import { ekle, paraToplami } from "./para-toplam";
import type { FaturaRow, ReportFilters, ReportResult } from "./types";
import { invoiceStatus, invoicePaymentStatus } from "@/lib/constants";
import { cariIsareti, faturaTipEtiketi, musteriTarafi } from "@/lib/fatura-yonu";

export async function fetchFaturaReport(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<FaturaRow>> {
  const where: any = { isDemo, deletedAt: null };

  const aralik = gunAraligi(filters.from, filters.to);
  if (aralik) where.issueDate = { ...where.issueDate, ...aralik };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.q) {
    where.OR = [
      { invoiceNo: { contains: filters.q, mode: "insensitive" } },
      { customer: { companyName: { contains: filters.q, mode: "insensitive" } } },
      { supplier: { companyName: { contains: filters.q, mode: "insensitive" } } },
    ];
  }

  const invoices = await prisma.invoice.findMany({
    where,
    orderBy: { issueDate: "desc" },
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
    },
  });

  const satis = new Map<string, number>();
  const alis = new Map<string, number>();

  const rows: FaturaRow[] = invoices.map((inv) => {
    const cariName = musteriTarafi(inv)
      ? inv.customer?.companyName ?? "Bilinmeyen Müşteri"
      : inv.supplier?.companyName ?? "Bilinmeyen Tedarikçi";

    const st = invoiceStatus(inv.status);

    if (inv.status !== "IPTAL") {
      const tutar = cariIsareti(inv.type) * Number(inv.totalAmount);
      ekle(musteriTarafi(inv) ? satis : alis, inv.currency, tutar);
    }

    return {
      FaturaNo: inv.invoiceNo,
      Tip: faturaTipEtiketi(inv),
      Cari: cariName,
      Tutar: Number(inv.totalAmount),
      KDV: Number(inv.taxAmount),
      ParaBirimi: inv.currency,
      Durum: st.label,
      DurumKodu: inv.status,
      Odeme: invoicePaymentStatus(inv.paymentStatus).label,
      Tarih: inv.issueDate.toLocaleDateString("tr-TR"),
      Vade: inv.dueDate.toLocaleDateString("tr-TR"),
    };
  });

  let filterLabel = "Tüm Faturalar";
  if (filters.from || filters.to) filterLabel = `${filters.from || "∞"} - ${filters.to || "∞"}`;

  return {
    rows,
    title: "Fatura Raporu",
    filterLabel,
    summaries: [
      { label: "Net Satış (İade Düşülmüş, İptal Hariç)", value: paraToplami(satis) },
      { label: "Net Alış (İade Düşülmüş, İptal Hariç)", value: paraToplami(alis) },
      { label: "Toplam Fatura Sayısı", value: String(invoices.length) },
    ],
  };
}
