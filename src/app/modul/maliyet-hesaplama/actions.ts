"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/auth";
import { QUOTE_VIEW_ROLES } from "@/lib/role-flags";
import { ADMIN_ROLES, hasRole } from "@/lib/roles";
import { DEFAULT_TAX_RATE_OPTIONS } from "@/lib/cost-settings-shared";

const schema = z.object({
  profitMarginPercent: z.coerce.number().min(0).max(100),
  profitMaxPercent: z.coerce.number().min(0).max(500),
  defaultTaxRate: z.coerce.number().min(0).max(100),
  taxRate0: z.coerce.number().min(0).max(100),
  taxRate1: z.coerce.number().min(0).max(100),
  taxRate2: z.coerce.number().min(0).max(100),
  taxLabel0: z.string().trim().min(1),
  taxLabel1: z.string().trim().min(1),
  taxLabel2: z.string().trim().min(1),
  brassScrapCoefficient: z.coerce.number().min(0).max(100),
  cuttingAllowanceMm: z.coerce.number().min(0).max(100),
  defaultBarLengthMm: z.coerce.number().min(1).max(20_000),
  barSafetyMarginMm: z.coerce.number().min(0).max(5_000),
  shiftCapacityMinutes: z.coerce.number().min(60).max(1440),
  dailyMachineCostStandard: z.coerce.number().min(0).max(999_999_999.99),
  dailyMachineCostStainless: z.coerce.number().min(0).max(999_999_999.99),
  vadeMarkupPercentPerMonth: z.coerce.number().min(0).max(50),
  defaultScrapKgPrice: z.coerce.number().min(0).max(999_999_999.99),
  defaultPlatingCost: z.coerce.number().min(0).max(999_999_999.99),
});

export async function saveCostCalculationSettings(formData: FormData) {
  const session = await getSession();
  if (!hasRole(session?.role, ADMIN_ROLES)) {
    return { ok: false, error: "Bu ayarları yalnızca sistem yöneticileri güncelleyebilir." };
  }

  const parsed = schema.safeParse({
    profitMarginPercent: formData.get("profitMarginPercent") ?? undefined,
    profitMaxPercent: formData.get("profitMaxPercent") ?? undefined,
    defaultTaxRate: formData.get("defaultTaxRate") ?? undefined,
    taxRate0: formData.get("taxRate0") ?? undefined,
    taxRate1: formData.get("taxRate1") ?? undefined,
    taxRate2: formData.get("taxRate2") ?? undefined,
    taxLabel0: formData.get("taxLabel0") ?? undefined,
    taxLabel1: formData.get("taxLabel1") ?? undefined,
    taxLabel2: formData.get("taxLabel2") ?? undefined,
    brassScrapCoefficient: formData.get("brassScrapCoefficient") ?? undefined,
    cuttingAllowanceMm: formData.get("cuttingAllowanceMm") ?? undefined,
    defaultBarLengthMm: formData.get("defaultBarLengthMm") ?? undefined,
    barSafetyMarginMm: formData.get("barSafetyMarginMm") ?? undefined,
    shiftCapacityMinutes: formData.get("shiftCapacityMinutes") ?? undefined,
    dailyMachineCostStandard: formData.get("dailyMachineCostStandard") ?? undefined,
    dailyMachineCostStainless: formData.get("dailyMachineCostStainless") ?? undefined,
    vadeMarkupPercentPerMonth: formData.get("vadeMarkupPercentPerMonth") ?? undefined,
    defaultScrapKgPrice: formData.get("defaultScrapKgPrice") ?? undefined,
    defaultPlatingCost: formData.get("defaultPlatingCost") ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(" · ") };
  }

  const d = parsed.data;
  if (d.profitMaxPercent < d.profitMarginPercent) {
    return { ok: false, error: "Maksimum kâr, minimum kârdan küçük olamaz." };
  }
  const taxRateOptionsJson = JSON.stringify([
    { rate: d.taxRate0, label: d.taxLabel0 },
    { rate: d.taxRate1, label: d.taxLabel1 },
    { rate: d.taxRate2, label: d.taxLabel2 },
  ]);

  try {
    if (!prisma.costCalculationSettings) {
      return { ok: false, error: "Veritabanı istemcisi güncel değil. Sunucuyu yeniden başlatın (npx prisma generate)." };
    }
    await prisma.costCalculationSettings.upsert({
      where: { id: "default" },
      update: {
        profitMarginPercent: d.profitMarginPercent,
        profitMaxPercent: d.profitMaxPercent,
        defaultTaxRate: d.defaultTaxRate,
        taxRateOptionsJson,
        brassScrapCoefficient: d.brassScrapCoefficient,
        cuttingAllowanceMm: d.cuttingAllowanceMm,
        defaultBarLengthMm: d.defaultBarLengthMm,
        barSafetyMarginMm: d.barSafetyMarginMm,
        shiftCapacityMinutes: d.shiftCapacityMinutes,
        dailyMachineCostStandard: d.dailyMachineCostStandard,
        dailyMachineCostStainless: d.dailyMachineCostStainless,
        vadeMarkupPercentPerMonth: d.vadeMarkupPercentPerMonth,
        defaultScrapKgPrice: d.defaultScrapKgPrice,
        defaultPlatingCost: d.defaultPlatingCost,
      },
      create: {
        id: "default",
        profitMarginPercent: d.profitMarginPercent,
        profitMaxPercent: d.profitMaxPercent,
        defaultTaxRate: d.defaultTaxRate,
        taxRateOptionsJson,
        brassScrapCoefficient: d.brassScrapCoefficient,
        cuttingAllowanceMm: d.cuttingAllowanceMm,
        defaultBarLengthMm: d.defaultBarLengthMm,
        barSafetyMarginMm: d.barSafetyMarginMm,
        shiftCapacityMinutes: d.shiftCapacityMinutes,
        dailyMachineCostStandard: d.dailyMachineCostStandard,
        dailyMachineCostStainless: d.dailyMachineCostStainless,
        vadeMarkupPercentPerMonth: d.vadeMarkupPercentPerMonth,
        defaultScrapKgPrice: d.defaultScrapKgPrice,
        defaultPlatingCost: d.defaultPlatingCost,
      },
    });

    revalidatePath("/modul/maliyet-hesaplama");
    revalidatePath("/modul/teklif");
    return { ok: true };
  } catch {
    return { ok: false, error: "Ayarlar kaydedilemedi." };
  }
}

export async function getCostSettingsFormDefaults() {
  await requireRole([...QUOTE_VIEW_ROLES]);
  if (!prisma.costCalculationSettings) {
    return {
      profitMarginPercent: 20,
      profitMaxPercent: 50,
      defaultTaxRate: 20,
      taxRate0: DEFAULT_TAX_RATE_OPTIONS[0].rate,
      taxLabel0: DEFAULT_TAX_RATE_OPTIONS[0].label,
      taxRate1: DEFAULT_TAX_RATE_OPTIONS[1].rate,
      taxLabel1: DEFAULT_TAX_RATE_OPTIONS[1].label,
      taxRate2: DEFAULT_TAX_RATE_OPTIONS[2].rate,
      taxLabel2: DEFAULT_TAX_RATE_OPTIONS[2].label,
      brassScrapCoefficient: 20,
      cuttingAllowanceMm: 3,
      defaultBarLengthMm: 3000,
      barSafetyMarginMm: 100,
      shiftCapacityMinutes: 540,
      dailyMachineCostStandard: 8000,
      dailyMachineCostStainless: 10000,
      vadeMarkupPercentPerMonth: 6,
      defaultScrapKgPrice: 0,
      defaultPlatingCost: 0,
      updatedAt: null,
    };
  }
  const row = await prisma.costCalculationSettings.findUnique({ where: { id: "default" } });
  const taxOptions = row?.taxRateOptionsJson
    ? (JSON.parse(row.taxRateOptionsJson) as { rate: number; label: string }[])
    : DEFAULT_TAX_RATE_OPTIONS;

  return {
    profitMarginPercent: row?.profitMarginPercent ?? 20,
    profitMaxPercent: row?.profitMaxPercent ?? 50,
    defaultTaxRate: row?.defaultTaxRate ?? 20,
    taxRate0: taxOptions[0]?.rate ?? 0,
    taxLabel0: taxOptions[0]?.label ?? DEFAULT_TAX_RATE_OPTIONS[0].label,
    taxRate1: taxOptions[1]?.rate ?? 10,
    taxLabel1: taxOptions[1]?.label ?? DEFAULT_TAX_RATE_OPTIONS[1].label,
    taxRate2: taxOptions[2]?.rate ?? 20,
    taxLabel2: taxOptions[2]?.label ?? DEFAULT_TAX_RATE_OPTIONS[2].label,
    brassScrapCoefficient: row?.brassScrapCoefficient ?? 20,
    cuttingAllowanceMm: row?.cuttingAllowanceMm ?? 3,
    defaultBarLengthMm: row?.defaultBarLengthMm ?? 3000,
    barSafetyMarginMm: row?.barSafetyMarginMm ?? 100,
    shiftCapacityMinutes: row?.shiftCapacityMinutes ?? 540,
    dailyMachineCostStandard: row?.dailyMachineCostStandard ?? 8000,
    dailyMachineCostStainless: row?.dailyMachineCostStainless ?? 10000,
    vadeMarkupPercentPerMonth: row?.vadeMarkupPercentPerMonth ?? 6,
    defaultScrapKgPrice: row?.defaultScrapKgPrice ?? 0,
    defaultPlatingCost: row?.defaultPlatingCost ?? 0,
    updatedAt: row?.updatedAt ?? null,
  };
}
