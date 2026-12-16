import { prisma } from "@/lib/prisma";
import { gunAraligi } from "@/lib/gun-araligi";
import { formatPhone } from "@/lib/phone";
import type { CariRow, ReportFilters, ReportResult } from "./types";

export async function fetchCariReport(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<CariRow>> {
  const customerWhere: any = { isDemo };
  const supplierWhere: any = { isDemo };

  const aralik = gunAraligi(filters.from, filters.to);
  if (aralik) {
    customerWhere.createdAt = { ...customerWhere.createdAt, ...aralik };
    supplierWhere.createdAt = { ...supplierWhere.createdAt, ...aralik };
  }

  if (filters.status) {
    customerWhere.status = filters.status;
    supplierWhere.status = filters.status;
  }

  if (filters.q) {
    customerWhere.OR = [
      { code: { contains: filters.q, mode: "insensitive" } },
      { companyName: { contains: filters.q, mode: "insensitive" } },
    ];
    supplierWhere.OR = [
      { code: { contains: filters.q, mode: "insensitive" } },
      { companyName: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  const [customers, suppliers] = await Promise.all([
    prisma.customer.findMany({
      where: customerWhere,
      orderBy: { companyName: "asc" },
      include: { contacts: { orderBy: { isDefault: "desc" }, take: 1 } },
    }),
    prisma.supplier.findMany({
      where: supplierWhere,
      orderBy: { companyName: "asc" },
      include: { contacts: { orderBy: { createdAt: "asc" }, take: 1 } },
    }),
  ]);

  const rows: CariRow[] = [];

  for (const c of customers) {
    const defaultContact = c.contacts?.[0];
    const name = defaultContact?.name ?? (c as any).contactName ?? "-";
    const phone = formatPhone(defaultContact?.phone ?? (c as any).phone) || "-";
    const email = defaultContact?.email ?? (c as any).email ?? "-";

    rows.push({
      Kodu: c.code,
      Unvan: c.companyName,
      Tip: "Müşteri",
      İletişim: name || "-",
      Telefon: phone || "-",
      EPosta: email || "-",
      Durum: c.status,
      Segment: c.segment ?? "-",
    });
  }

  for (const s of suppliers) {
    const defaultContact = s.contacts?.[0];
    const name = defaultContact?.name ?? (s as any).contactName ?? "-";
    const phone = formatPhone(defaultContact?.phone ?? (s as any).phone) || "-";
    const email = defaultContact?.email ?? (s as any).email ?? "-";

    rows.push({
      Kodu: s.code,
      Unvan: s.companyName,
      Tip: "Tedarikçi",
      İletişim: name || "-",
      Telefon: phone || "-",
      EPosta: email || "-",
      Durum: s.status,
      Segment: s.segment ?? "-",
    });
  }

  let filterLabel = "Tüm Cari Hesaplar";
  if (filters.from || filters.to) filterLabel = `Eklenme: ${filters.from || "∞"} - ${filters.to || "∞"}`;

  return {
    rows,
    title: "Cari Hesap Raporu",
    filterLabel,
    summaries: [
      { label: "Toplam Müşteri", value: String(customers.length) },
      { label: "Toplam Tedarikçi", value: String(suppliers.length) },
      { label: "Genel Toplam", value: String(customers.length + suppliers.length) },
    ],
  };
}
