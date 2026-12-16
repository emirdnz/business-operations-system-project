import { prisma } from "@/lib/prisma";
import type { PersonelRow, ReportFilters, ReportResult } from "./types";

export async function fetchPersonelReport(
  isDemo: boolean,
  filters: ReportFilters
): Promise<ReportResult<PersonelRow>> {
  const where: any = { isDemo };

  if (filters.status) {
    if (filters.status === "AKTIF") where.active = true;
    else if (filters.status === "PASIF") where.active = false;
  }

  if (filters.q) {
    where.OR = [
      { code: { contains: filters.q, mode: "insensitive" } },
      { fullName: { contains: filters.q, mode: "insensitive" } },
      { title: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  const employees = await prisma.employee.findMany({
    where,
    orderBy: { fullName: "asc" },
  });

  let aktifSayisi = 0;

  const rows: PersonelRow[] = employees.map((e) => {
    if (e.active) aktifSayisi++;

    return {
      Kod: e.code,
      AdSoyad: e.fullName,
      Unvan: e.title ?? "-",
      Telefon: e.phone ?? "-",
      Durum: e.active ? "AKTİF" : "PASİF",
      Başlangıç: e.startDate ? e.startDate.toLocaleDateString("tr-TR") : "Belirtilmedi",
    };
  });

  let filterLabel = "Tüm Personeller";
  if (filters.status) filterLabel = `Durum: ${filters.status}`;

  return {
    rows,
    title: "Personel Raporu",
    filterLabel,
    summaries: [
      { label: "Toplam Personel", value: String(employees.length) },
      { label: "Aktif Personel", value: String(aktifSayisi) },
      { label: "Pasif Personel", value: String(employees.length - aktifSayisi) },
    ],
  };
}
