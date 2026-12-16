import {
  quoteCostBreakdown,
  quoteLineTotal,
  isPriceBelowCost,
  type QuoteCostBreakdown,
} from "@/lib/quote-calc";
import type { CostCalculationParams } from "@/lib/cost-settings-shared";
import type { Prisma } from "@prisma/client";
import { lineNoAt } from "@/lib/account-code";

export type TrustedQuoteItemInput = {
  lineNo?: number;
  description: string;
  productCode?: string | null;
  partyProductCode?: string | null;
  materialId: string;
  quantity: number;
  toleranceQty?: number;
  materialType: string;
  processingTime: number;
  partLength: number;
  cuttingAllowanceMm?: number;
  materialChart: number;
  materialKgPrice: number;
  scrapKgPrice: number;
  netMachinedWeightGr?: number;
  platingCost: number;
  technicalDrawing?: string | null;
  netWeightCalc?: unknown;
  unitPrice: number;
};

export type ServerQuoteItem = TrustedQuoteItemInput & {
  lineNo: number;
  toleranceQty: number;
  cuttingAllowanceMm: number;
  netMachinedWeightGr: number;
  unitCost: number;
  lineTotalExclTax: number;
  breakdown: QuoteCostBreakdown;
};

export type QuoteExpenseInput = {
  freightCostTry: number;
  insuranceCostTry: number;
  customsCostTry: number;
};

export type ServerQuoteTotals = {
  items: ServerQuoteItem[];
  subtotalExclTax: number;
  expensesExclTax: number;
  taxableBase: number;
  taxAmount: number;
  totalAmountInclTax: number;
  taxRate: number;
  expensesTry: QuoteExpenseInput;
};

export type BuildQuoteTotalsResult =
  | { ok: true; data: ServerQuoteTotals }
  | { ok: false; error: string };

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildTrustedQuoteTotals(args: {
  items: TrustedQuoteItemInput[];
  taxRate: number;
  paymentTermDays: number;
  costParams: CostCalculationParams;
  currency: string;
  exchangeRate?: number | null;
  allowedTaxRates?: number[];
  expenses?: Partial<QuoteExpenseInput>;
}): BuildQuoteTotalsResult {
  const {
    items,
    taxRate,
    paymentTermDays,
    costParams,
    currency,
    exchangeRate,
    allowedTaxRates,
    expenses,
  } = args;

  if (!items.length) {
    return { ok: false, error: "En az bir kalem girilmeli." };
  }

  if (allowedTaxRates?.length && !allowedTaxRates.includes(taxRate)) {
    return { ok: false, error: `Geçersiz KDV oranı: %${taxRate}` };
  }

  const fx =
    currency !== "TRY" && exchangeRate && exchangeRate > 0 ? exchangeRate : 1;

  const expensesTry: QuoteExpenseInput = {
    freightCostTry: nonNeg(expenses?.freightCostTry),
    insuranceCostTry: nonNeg(expenses?.insuranceCostTry),
    customsCostTry: nonNeg(expenses?.customsCostTry),
  };
  const expensesTryTotal =
    expensesTry.freightCostTry + expensesTry.insuranceCostTry + expensesTry.customsCostTry;

  if (currency !== "TRY" && expensesTryTotal > 0 && !(exchangeRate && exchangeRate > 0)) {
    return {
      ok: false,
      error:
        "İhracat masrafı girilmiş ama döviz kuru okunamadı. Masraflar TL girildiği " +
        `için ${currency} karşılığı hesaplanamıyor — kur yüklenmesini bekleyin veya masrafları sıfırlayın.`,
    };
  }

  const serverItems: ServerQuoteItem[] = [];
  let subtotalExclTax = 0;

  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    const qty = Number(raw.quantity) || 0;
    const unitPrice = Number(raw.unitPrice) || 0;

    if (qty <= 0) {
      return { ok: false, error: `Kalem ${i + 1}: miktar 0'dan büyük olmalı.` };
    }
    if (unitPrice < 0) {
      return { ok: false, error: `Kalem ${i + 1}: birim fiyat geçersiz.` };
    }

    const breakdown = quoteCostBreakdown(
      {
        quantity: qty,
        materialType: raw.materialType,
        processingTime: Number(raw.processingTime) || 0,
        partLength: Number(raw.partLength) || 0,
        cuttingAllowanceMm: raw.cuttingAllowanceMm,
        materialChart: Number(raw.materialChart) || 0,
        materialKgPrice: Number(raw.materialKgPrice) || 0,
        scrapKgPrice: Number(raw.scrapKgPrice) || 0,
        netMachinedWeightGr: Number(raw.netMachinedWeightGr) || 0,
        platingCost: Number(raw.platingCost) || 0,
      },
      costParams,
      paymentTermDays,
    );

    if (breakdown.baseGrossWeightGr > 0 && (Number(raw.materialKgPrice) || 0) <= 0) {
      return {
        ok: false,
        error:
          `Kalem ${i + 1} (${raw.description}): malzeme cetveli girilmiş ama hammadde kg fiyatı 0. ` +
          `Malzeme maliyeti sıfır hesaplanır ve zarar kontrolü çalışmaz. Kg fiyatını girin; ` +
          `malzemeyi müşteri temin ediyorsa cetveli (kg/m) 0 bırakın.`,
      };
    }

    if (breakdown.baseGrossWeightGr > 0 && (Number(raw.processingTime) || 0) <= 0) {
      return {
        ok: false,
        error:
          `Kalem ${i + 1} (${raw.description}): malzeme cetveli girilmiş ama işleme süresi 0. ` +
          `İşçilik sıfır hesaplanır ve zarar kontrolü çalışmaz. Süreyi (saniye/adet) girin; ` +
          `parça işlenmiyorsa (hazır alınıp satılıyorsa) cetveli (kg/m) 0 bırakın.`,
      };
    }

    const unitCostInQuoteCurrency = round2(breakdown.unitCost / fx);

    if (isPriceBelowCost(unitPrice, unitCostInQuoteCurrency)) {
      return {
        ok: false,
        error: `Kalem ${i + 1}: birim fiyat birim maliyetin altında (zarar satışı engellendi).`,
      };
    }

    const lineTotalExclTax = quoteLineTotal(qty, unitPrice);
    subtotalExclTax = round2(subtotalExclTax + lineTotalExclTax);

    serverItems.push({
      ...raw,
      lineNo: raw.lineNo ?? lineNoAt(i),
      toleranceQty: raw.toleranceQty ?? 0,
      cuttingAllowanceMm: breakdown.cuttingAllowanceMm,
      netMachinedWeightGr: Number(raw.netMachinedWeightGr) || 0,
      unitPrice,
      unitCost: unitCostInQuoteCurrency,
      lineTotalExclTax,
      breakdown,
    });
  }

  const expensesExclTax = round2(expensesTryTotal / fx);
  const taxableBase = round2(subtotalExclTax + expensesExclTax);
  const taxAmount = round2((taxableBase * taxRate) / 100);
  const totalAmountInclTax = round2(taxableBase + taxAmount);

  return {
    ok: true,
    data: {
      items: serverItems,
      subtotalExclTax,
      expensesExclTax,
      taxableBase,
      taxAmount,
      totalAmountInclTax,
      taxRate,
      expensesTry,
    },
  };
}

function nonNeg(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function toPrismaQuoteItemCreate(it: ServerQuoteItem) {
  return {
    lineNo: it.lineNo,
    description: it.description,
    productCode: it.productCode || null,
    partyProductCode: it.partyProductCode || null,
    materialId: it.materialId || null,
    quantity: it.quantity,
    toleranceQty: it.toleranceQty,
    materialType: it.materialType,
    processingTime: it.processingTime || 0,
    partLength: it.partLength || 0,
    cuttingAllowanceMm: it.cuttingAllowanceMm,
    materialChart: it.materialChart || 0,
    materialKgPrice: it.materialKgPrice || 0,
    scrapKgPrice: it.scrapKgPrice || 0,
    netMachinedWeightGr: it.netMachinedWeightGr || 0,
    platingCost: it.platingCost || 0,
    technicalDrawing: it.technicalDrawing || null,
    ...(it.netWeightCalc && typeof it.netWeightCalc === "object"
      ? { netWeightCalc: it.netWeightCalc as Prisma.InputJsonValue }
      : {}),
    unitCost: it.unitCost,
    unitPrice: it.unitPrice,
  };
}
