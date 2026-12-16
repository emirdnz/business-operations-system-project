export type TaxRateOption = { rate: number; label: string };

export type CostCalculationParams = {
  profitMarginPercent: number;
  profitMarginMultiplier: number;
  profitMaxPercent: number;
  defaultTaxRate: number;
  taxRateOptions: TaxRateOption[];
  brassScrapCoefficient: number;
  cuttingAllowanceMm: number;
  defaultBarLengthMm: number;
  barSafetyMarginMm: number;
  shiftCapacityMinutes: number;
  dailyMachineCostStandard: number;
  dailyMachineCostStainless: number;
  vadeMarkupPercentPerMonth: number;
  defaultScrapKgPrice: number;
  defaultPlatingCost: number;
};

export const DEFAULT_TAX_RATE_OPTIONS: TaxRateOption[] = [
  { rate: 0, label: "%0 (İhracat / Muaf)" },
  { rate: 10, label: "%10 KDV" },
  { rate: 20, label: "%20 KDV (Standart)" },
];

export const DEFAULT_COST_PARAMS: CostCalculationParams = {
  profitMarginPercent: 20,
  profitMarginMultiplier: 1.2,
  profitMaxPercent: 50,
  defaultTaxRate: 20,
  taxRateOptions: DEFAULT_TAX_RATE_OPTIONS,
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
};

function parseTaxRateOptions(raw: string | null | undefined): TaxRateOption[] {
  if (!raw) return DEFAULT_TAX_RATE_OPTIONS;
  try {
    const parsed = JSON.parse(raw) as TaxRateOption[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_TAX_RATE_OPTIONS;
    return parsed
      .filter((item) => typeof item.rate === "number" && typeof item.label === "string")
      .map((item) => ({ rate: item.rate, label: item.label }));
  } catch {
    return DEFAULT_TAX_RATE_OPTIONS;
  }
}

function num(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function toCostParams(row: {
  profitMarginPercent: number;
  profitMaxPercent?: number;
  defaultTaxRate: number;
  taxRateOptionsJson: string;
  brassScrapCoefficient: number;
  cuttingAllowanceMm: number;
  defaultBarLengthMm: number;
  barSafetyMarginMm?: number;
  shiftCapacityMinutes: number;
  dailyMachineCostStandard: number;
  dailyMachineCostStainless: number;
  vadeMarkupPercentPerMonth: number;
  defaultScrapKgPrice: number;
  defaultPlatingCost: number;
}): CostCalculationParams {
  const profitMarginPercent = num(row.profitMarginPercent, DEFAULT_COST_PARAMS.profitMarginPercent);
  return {
    profitMarginPercent,
    profitMarginMultiplier: 1 + profitMarginPercent / 100,
    profitMaxPercent: Math.max(num(row.profitMaxPercent, DEFAULT_COST_PARAMS.profitMaxPercent), profitMarginPercent),
    defaultTaxRate: num(row.defaultTaxRate, DEFAULT_COST_PARAMS.defaultTaxRate),
    taxRateOptions: parseTaxRateOptions(row.taxRateOptionsJson),
    brassScrapCoefficient: num(row.brassScrapCoefficient, DEFAULT_COST_PARAMS.brassScrapCoefficient),
    cuttingAllowanceMm: num(row.cuttingAllowanceMm, DEFAULT_COST_PARAMS.cuttingAllowanceMm),
    defaultBarLengthMm: num(row.defaultBarLengthMm, DEFAULT_COST_PARAMS.defaultBarLengthMm),
    barSafetyMarginMm: Math.max(0, num(row.barSafetyMarginMm, DEFAULT_COST_PARAMS.barSafetyMarginMm)),
    shiftCapacityMinutes: num(row.shiftCapacityMinutes, DEFAULT_COST_PARAMS.shiftCapacityMinutes),
    dailyMachineCostStandard: num(row.dailyMachineCostStandard, DEFAULT_COST_PARAMS.dailyMachineCostStandard),
    dailyMachineCostStainless: num(row.dailyMachineCostStainless, DEFAULT_COST_PARAMS.dailyMachineCostStainless),
    vadeMarkupPercentPerMonth: num(row.vadeMarkupPercentPerMonth, DEFAULT_COST_PARAMS.vadeMarkupPercentPerMonth),
    defaultScrapKgPrice: num(row.defaultScrapKgPrice, DEFAULT_COST_PARAMS.defaultScrapKgPrice),
    defaultPlatingCost: num(row.defaultPlatingCost, DEFAULT_COST_PARAMS.defaultPlatingCost),
  };
}

export function vadeMarkupMultiplier(paymentTermDays: number, vadeMarkupPercentPerMonth: number): number {
  return 1 + (paymentTermDays / 30) * (vadeMarkupPercentPerMonth / 100);
}

export function suggestedMinUnitPrice(
  unitCost: number,
  params: CostCalculationParams,
  paymentTermDays: number,
): number {
  return unitCost * params.profitMarginMultiplier * vadeMarkupMultiplier(paymentTermDays, params.vadeMarkupPercentPerMonth);
}

export type PriceLevel = { key: "min" | "mid" | "max"; label: string; percent: number; price: number };

export function priceLevels(unitCost: number, params: CostCalculationParams, paymentTermDays: number): PriceLevel[] {
  const vade = vadeMarkupMultiplier(paymentTermDays, params.vadeMarkupPercentPerMonth);
  const min = params.profitMarginPercent;
  const max = Math.max(params.profitMaxPercent, min);
  const mid = (min + max) / 2;
  const at = (pct: number) => unitCost * (1 + pct / 100) * vade;
  return [
    { key: "min", label: "Min", percent: min, price: at(min) },
    { key: "mid", label: "Orta", percent: mid, price: at(mid) },
    { key: "max", label: "Maks", percent: max, price: at(max) },
  ];
}

export type BarPlan = {
  barLengthMm: number;
  usableMm: number;
  pieceLengthMm: number;
  quantity: number;
  exactPiecesPerBar: number;
  piecesPerBar: number;
  exactBars: number;
  bars: number;
  purchaseKg: number;
};

export function barPlan(
  pieceLengthMm: number,
  quantity: number,
  barLengthMm: number,
  safetyMarginMm: number,
  materialChartGrPerMm: number,
): BarPlan {
  const usableMm = Math.max(0, barLengthMm - safetyMarginMm);
  const fits = pieceLengthMm > 0 && pieceLengthMm <= usableMm;
  const exactPiecesPerBar = fits ? Math.round((usableMm / pieceLengthMm) * 100) / 100 : 0;
  const piecesPerBar = Math.round(exactPiecesPerBar);
  const exactBars = piecesPerBar > 0 && quantity > 0 ? quantity / piecesPerBar : 0;
  const bars = Math.ceil(exactBars);
  return {
    barLengthMm,
    usableMm,
    pieceLengthMm,
    quantity,
    exactPiecesPerBar,
    piecesPerBar,
    exactBars,
    bars,
    purchaseKg: (bars * barLengthMm * (materialChartGrPerMm || 0)) / 1000,
  };
}

const fmtTr = (x: number, digits = 2) =>
  new Intl.NumberFormat("tr-TR", { maximumFractionDigits: digits }).format(x);

export function barPlanSteps(bp: BarPlan): { pieceStep: string; barStep: string } {
  const pieceStep =
    `${fmtTr(bp.usableMm)} mm ÷ ${fmtTr(bp.pieceLengthMm)} mm = ` +
    (bp.exactPiecesPerBar === bp.piecesPerBar
      ? `boy başına ${fmtTr(bp.piecesPerBar)} parça`
      : `${fmtTr(bp.exactPiecesPerBar)} → boy başına ${fmtTr(bp.piecesPerBar)} parça`);
  let digits = 2;
  while (
    digits < 4 &&
    !Number.isInteger(bp.exactBars) &&
    Number.isInteger(Math.round(bp.exactBars * 10 ** digits) / 10 ** digits)
  )
    digits++;
  const barStep =
    `${fmtTr(bp.quantity)} adet ÷ ${fmtTr(bp.piecesPerBar)} = ` +
    (Number.isInteger(bp.exactBars)
      ? `${fmtTr(bp.bars)} boy`
      : `${fmtTr(bp.exactBars, digits)} → ${fmtTr(bp.bars)} boy`);
  return { pieceStep, barStep };
}

export const COST_ENGINE_FORMULAS = [
  "Toplam parça boyu (mm) = İşlenmiş boy (teknik resim) + Kesme payı",
  "Brüt ağırlık (gr/ad) = Malzeme cetveli (kg/m = gr/mm) × Toplam parça boyu (mm)",
  "Toplam malzeme = (Brüt ağırlık ÷ 1000) × Üretim adedi × Malzeme kg fiyatı",
  "Günlük parça = Vardiya kapasitesi (dk) ÷ (İşleme süresi (sn/adet) ÷ 60)",
  "Toplam işçilik = (Üretim adedi ÷ Günlük parça) × Günlük makine maliyeti",
  "Talaş iadesi (Pirinç) = ((Brüt ağırlık − İşlenmiş net ağırlık) ÷ 1000) × (1 + Katsayı/100) × Üretim adedi × Talaş kg fiyatı",
  "Çıplak birim maliyet = ((İşçilik + Malzeme − Talaş iadesi) ÷ Üretim adedi) + Kaplama",
  "Fiyat seviyeleri = Çıplak birim maliyet × (1 + Kâr %) × Vade çarpanı — Min %, Maks %, Orta = (Min + Maks) ÷ 2",
  "Tedarik ihtiyacı = (Brüt ağırlık × Üretim adedi) ÷ 1000 → kg · × kg fiyatı = hammadde tutarı",
  "Parça / çubuk = (Çubuk boyu − Fener payı) ÷ Toplam parça boyu, düz yuvarlanır (43,94 → 44 · 43,40 → 43) · Boy = Adet ÷ Parça/çubuk, hep yukarı (22,73 → 23) (çubuk boyu: malzeme kartı, yoksa varsayılan)",
  "İhracat toplamı = Ara toplam + Kargo + Sigorta + Gümrük/Beyanname (TL masraflar teklif kuruyla çevrilir)",
] as const;
