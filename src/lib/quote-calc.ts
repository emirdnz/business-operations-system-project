import {
  DEFAULT_COST_PARAMS,
  type CostCalculationParams,
  suggestedMinUnitPrice,
  vadeMarkupMultiplier,
} from "@/lib/cost-settings-shared";

export { suggestedMinUnitPrice, vadeMarkupMultiplier };
export type { CostCalculationParams };

export const MATERIAL_TYPES = [
  { value: "PASLANMAZ", label: "Paslanmaz Çelik" },
  { value: "OTOMAT", label: "Otomat Çeliği" },
  { value: "PIRINC", label: "Pirinç" },
  { value: "ALUMINYUM", label: "Alüminyum" },
  { value: "DERLIN", label: "Derlin" },
] as const;

export type MaterialType = (typeof MATERIAL_TYPES)[number]["value"];

export type QuoteCostRow = {
  quantity: number;
  materialType: string;
  processingTime: number;
  partLength: number;
  cuttingAllowanceMm?: number;
  materialChart: number;
  materialKgPrice: number;
  scrapKgPrice: number;
  netMachinedWeightGr: number;
  platingCost: number;
};

export type QuoteCostBreakdown = {
  quantity: number;
  dailyMachineCost: number;
  totalLabor: number;
  grossWeightKg: number;
  totalGrossMaterial: number;
  scrapRefund: number;
  netTotalCost: number;
  unitCost: number;
  suggestedMinPrice: number;
  baseGrossWeightGr: number;
  stockLengthMm: number;
  cuttingAllowanceMm: number;
  scrapSkippedNoNet: boolean;
  scrapNetExceedsGross: boolean;
  unitSwarfGr: number;
};

export function quoteCostBreakdown(
  row: QuoteCostRow,
  params: CostCalculationParams = DEFAULT_COST_PARAMS,
  paymentTermDays = 0,
): QuoteCostBreakdown {
  const qty = Number(row.quantity) || 0;

  const dailyMachineCost =
    row.materialType === "PASLANMAZ"
      ? params.dailyMachineCostStainless
      : params.dailyMachineCostStandard;

  const processingTimeSeconds = Number(row.processingTime) || 0;
  const processingTimeMin = processingTimeSeconds / 60;
  const partsPerDay =
    processingTimeMin > 0 ? params.shiftCapacityMinutes / processingTimeMin : 0;
  const totalLabor =
    partsPerDay > 0 && qty > 0 ? (qty / partsPerDay) * dailyMachineCost : 0;

  const partLength = Number(row.partLength) || 0;
  const cuttingAllowanceMm = Number(row.cuttingAllowanceMm ?? params.cuttingAllowanceMm) || 0;
  const stockLengthMm = partLength + cuttingAllowanceMm;
  const materialChart = Number(row.materialChart) || 0;
  const grossWeightKg = (materialChart * stockLengthMm) / 1000;

  const materialKgPrice = Number(row.materialKgPrice) || 0;
  const totalGrossMaterial = grossWeightKg * qty * materialKgPrice;

  const scrapKgPrice = Number(row.scrapKgPrice) || 0;
  const netMachinedWeightGr = Number(row.netMachinedWeightGr) || 0;

  let scrapRefund = 0;
  let scrapSkippedNoNet = false;
  let scrapNetExceedsGross = false;
  let unitSwarfGr = 0;
  const baseGrossWeightGr = materialChart * stockLengthMm;
  if (row.materialType === "PIRINC" && netMachinedWeightGr <= 0) {
    scrapSkippedNoNet = true;
  } else if (row.materialType === "PIRINC") {
    const swarfWeightGr = Math.max(0, baseGrossWeightGr - netMachinedWeightGr);
    scrapNetExceedsGross = netMachinedWeightGr > baseGrossWeightGr + 0.005;
    unitSwarfGr = swarfWeightGr;
    const multiplier = 1 + (params.brassScrapCoefficient / 100);
    const unitScrapRefund = (swarfWeightGr / 1000) * multiplier * scrapKgPrice;
    scrapRefund = unitScrapRefund * qty;
  }

  const platingCost = Number(row.platingCost) || 0;

  const netTotalCost = totalLabor + totalGrossMaterial - scrapRefund;
  const baseUnitCost = qty > 0 ? netTotalCost / qty : 0;
  const unitCost = baseUnitCost + platingCost;
  
  const suggestedMinPrice = unitCost * params.profitMarginMultiplier * vadeMarkupMultiplier(paymentTermDays, params.vadeMarkupPercentPerMonth);

  return {
    quantity: qty,
    dailyMachineCost,
    totalLabor: round2(totalLabor),
    grossWeightKg: round4(grossWeightKg),
    totalGrossMaterial: round2(totalGrossMaterial),
    scrapRefund: round2(scrapRefund),
    netTotalCost: round2(netTotalCost),
    unitCost: round2(unitCost),
    suggestedMinPrice: round2(suggestedMinPrice),
    baseGrossWeightGr: round2(baseGrossWeightGr),
    stockLengthMm: round2(stockLengthMm),
    cuttingAllowanceMm,
    scrapSkippedNoNet,
    scrapNetExceedsGross,
    unitSwarfGr: round2(unitSwarfGr),
  };
}

export function quoteLineTotal(quantity: number, unitPrice: number): number {
  return round2((Number(quantity) || 0) * (Number(unitPrice) || 0));
}

export function quoteLineTotalWithTax(quantity: number, unitPrice: number, taxRate: number): number {
  const excludingTax = quoteLineTotal(quantity, unitPrice);
  return round2(excludingTax * (1 + (Number(taxRate) || 0) / 100));
}

export function isPriceBelowMinimum(unitPrice: number, suggestedMinPrice: number): boolean {
  return (Number(unitPrice) || 0) > 0 && unitPrice < suggestedMinPrice;
}

export function isPriceBelowCost(unitPrice: number, unitCost: number): boolean {
  return (Number(unitPrice) || 0) > 0 && (Number(unitCost) || 0) > 0 && unitPrice < unitCost;
}

export function fmtQuoteMoney(n: number, currency: string) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(n);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
