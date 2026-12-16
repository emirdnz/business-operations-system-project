import { prisma } from "@/lib/prisma";

export const DEFAULT_EXPENSE_CATEGORIES = [
  { code: "AKARYAKIT_ULASIM", name: "Akaryakıt / Ulaşım", sortOrder: 10 },
  { code: "HIRDAVAT_ATOLYE_SARF", name: "Hırdavat / Atölye Sarf", sortOrder: 20 },
  { code: "YEMEK_MUTFAK", name: "Yemek / Mutfak", sortOrder: 30 },
  { code: "KARGO_NAKLIYE", name: "Kargo / Nakliye", sortOrder: 40 },
  { code: "TAMIR_BAKIM", name: "Tamir / Bakım", sortOrder: 50 },
  { code: "OFIS_KIRTASIYE", name: "Ofis / Kırtasiye", sortOrder: 60 },
  { code: "DIS_HIZMET", name: "Dış Hizmet", sortOrder: 70 },
  { code: "DIGER", name: "Diğer", sortOrder: 90 },
] as const;

export async function ensureExpenseCategories(): Promise<void> {
  const mevcut = await prisma.expenseCategory.findMany({ select: { code: true } });
  const var_ = new Set(mevcut.map((c) => c.code));
  const eksik = DEFAULT_EXPENSE_CATEGORIES.filter((c) => !var_.has(c.code));
  if (eksik.length === 0) return;
  await prisma.expenseCategory.createMany({
    data: eksik.map((c) => ({ code: c.code, name: c.name, sortOrder: c.sortOrder, taxDeductible: true, isActive: true })),
    skipDuplicates: true,
  });
}
