import React from "react";
import { Trash2, Settings, FileUp, Calculator } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import NetWeightCalculator from "@/app/modul/teklif/components/NetWeightCalculator";
import {
  chartFromBarWeight,
  chartFromCatalog,
  chartFromSection,
  densityForMaterial,
  type BarShape,
} from "@/lib/net-weight";
import {
  MATERIAL_TYPES,
  isPriceBelowCost,
  fmtQuoteMoney,
} from "@/lib/quote-calc";
import {
  barPlan,
  barPlanSteps,
  priceLevels,
  vadeMarkupMultiplier,
  type CostCalculationParams,
} from "@/lib/cost-settings-shared";
import StockCombobox, { type CustomerPartOption } from "@/components/StockCombobox";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import FixedDecimalInput from "@/components/FixedDecimalInput";
import type { SearchableProduct } from "@/components/SearchableProductInput";
import { type CariPartyOption } from "@/lib/quote-party";
import { ERP_FIELD } from "@/lib/ui-classes";
import { type Row } from "@/app/modul/teklif/components/types";

const readOnlyCls =
  "w-full cursor-not-allowed rounded-lg border border-dashed border-slate-300 bg-slate-100/70 px-3 py-2.5 text-sm text-slate-500 outline-none dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-400";

const fmtPct = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n);
const fmtNum = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(Number(n) || 0);
const fmtNum3 = (n: number) =>
  new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(n) || 0);

function UnitField({
  label,
  unit,
  hint,
  children,
}: {
  label: string;
  unit: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
      {label}
      <span className="relative block">
        {children}
        <span className="pointer-events-none absolute right-3 top-0 flex h-[38px] items-center text-xs text-[var(--color-text-muted)]">
          {unit}
        </span>
      </span>
      {hint && <span className="text-[10px] font-normal text-[var(--color-text-muted)]">{hint}</span>}
    </label>
  );
}

const pillCls = (on: boolean) =>
  `rounded-md px-3 py-1.5 font-medium transition ${
    on
      ? "bg-sky-600 text-white"
      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-input)] hover:text-[var(--color-text-primary)]"
  }`;

const fmtUpTo3 = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 }).format(Number(n) || 0);

type ChartWay = "SECTION" | "CATALOG" | "WEIGHED";
const CHART_WAYS: { key: ChartWay; label: string }[] = [
  { key: "SECTION", label: "Ölçüden hesapla" },
  { key: "CATALOG", label: "Tablodan yaz" },
  { key: "WEIGHED", label: "Tarttım" },
];
const BAR_SHAPES: { key: BarShape; label: string; size: string }[] = [
  { key: "ROUND", label: "Yuvarlak", size: "Çap" },
  { key: "HEX", label: "Altıgen", size: "Anahtar ağzı" },
  { key: "SQUARE", label: "Kare", size: "Kenar" },
];

function ChartFinder({
  materialType,
  currentChart,
  barLengthMm,
  onApply,
  onClose,
}: {
  materialType: string;
  currentChart: number;
  barLengthMm: number;
  onApply: (chart: number) => void;
  onClose: () => void;
}) {
  const [way, setWay] = React.useState<ChartWay>("SECTION");
  const [shape, setShape] = React.useState<BarShape>("ROUND");
  const [size, setSize] = React.useState(0);
  const [catalog, setCatalog] = React.useState(0);
  const [kg, setKg] = React.useState(0);

  const density = densityForMaterial(materialType);
  const materialLabel = MATERIAL_TYPES.find((m) => m.value === materialType)?.label;
  const section = chartFromSection(shape, size, density ?? 0);
  const meters = barLengthMm / 1000;
  const chart =
    way === "SECTION" ? section.chart : way === "CATALOG" ? chartFromCatalog(catalog) : chartFromBarWeight(kg, barLengthMm);
  const shapeInfo = BAR_SHAPES.find((s) => s.key === shape) ?? BAR_SHAPES[0];
  const areaStep =
    shape === "ROUND" ? `π × ${fmtUpTo3(size / 2)}²` : shape === "HEX" ? `0,866 × ${fmtUpTo3(size)}²` : `${fmtUpTo3(size)}²`;
  const warnCls = "font-medium text-amber-700 dark:text-amber-300";
  const mutedCls = "text-[var(--color-text-muted)]";
  const calcCls = "tabular-nums text-[var(--color-text-secondary)]";

  return (
    <div className="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/[0.04] p-3 text-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-semibold text-[var(--color-text-primary)]">Cetvel — 1 metre çubuğun ağırlığı</p>
        <p className={`tabular-nums ${mutedCls}`}>
          Şu an:{" "}
          <strong className="text-[var(--color-text-primary)]">
            {currentChart > 0 ? `${fmtNum3(currentChart)} kg/m` : "boş"}
          </strong>
        </p>
      </div>
      <p className={`mt-0.5 ${mutedCls}`}>Fiyat ve alınacak hammadde bununla hesaplanır.</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="font-medium text-[var(--color-text-secondary)]">Nasıl bulalım?</span>
        <div
          className="inline-flex flex-wrap rounded-lg border border-[var(--color-panel-border)] p-0.5"
          role="tablist"
          aria-label="Cetveli bulma yolu"
        >
          {CHART_WAYS.map((w) => (
            <button
              key={w.key}
              type="button"
              role="tab"
              aria-selected={way === w.key}
              onClick={() => setWay(w.key)}
              className={pillCls(way === w.key)}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2" role="tabpanel">
        {way === "SECTION" && (
          <>
            <p className={mutedCls}>
              En kolayı: çubuğun ham ölçüsünü yaz (parçanın değil). Yoğunluk kalemin malzemesinden gelir.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[var(--color-text-secondary)]">Şekil</span>
              <div
                className="inline-flex flex-wrap rounded-lg border border-[var(--color-panel-border)] p-0.5"
                role="radiogroup"
                aria-label="Çubuğun şekli"
              >
                {BAR_SHAPES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    role="radio"
                    aria-checked={shape === s.key}
                    onClick={() => setShape(s.key)}
                    className={pillCls(shape === s.key)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <UnitField label={shapeInfo.size} unit="mm" hint="Altıgende anahtar ağzı, karede kenar">
                <FormattedNumberInput
                  maxVal={1000}
                  value={size}
                  onChange={(n: number) => setSize(n)}
                  aria-label={`${shapeInfo.size} (mm)`}
                  placeholder="ör. 20"
                  className={`${ERP_FIELD} tabular-nums pr-10`}
                />
              </UnitField>
            </div>
            {density ? (
              <p className={mutedCls}>
                Malzeme: <span className="text-[var(--color-text-primary)]">{materialLabel}</span> · {fmtUpTo3(density)} g/cm³
                (kalemden)
                {materialType === "DERLIN" && (
                  <> — Derlin (POM) yoğunluğu. Malzeme Kestamid ise yoğunluk farklıdır: &quot;Tarttım&quot; ya da &quot;Tablodan yaz&quot; ile gir.</>
                )}
              </p>
            ) : materialType ? (
              <p className={warnCls}>
                {materialLabel ?? materialType} için yoğunluk tanımlı değil — &quot;Tablodan yaz&quot; ya da &quot;Tarttım&quot;
                yolunu kullan.
              </p>
            ) : (
              <p className={warnCls}>Önce kalemin malzeme tipini seç — yoğunluk ondan gelir.</p>
            )}
            {section.chart > 0 && density && (
              <p className={calcCls}>
                {areaStep} = {fmtNum(section.area)} mm² × {fmtUpTo3(density)} ÷ 1000 ={" "}
                <strong className="text-[var(--color-text-primary)]">{fmtNum3(section.chart)} kg/m</strong>
              </p>
            )}
          </>
        )}

        {way === "CATALOG" && (
          <>
            <p className={mutedCls}>Tedarikçi kataloğunda ya da çelik cetvelinde yazan kg/m değerini gir.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <UnitField label="Katalogdaki değer" unit="kg/m" hint="Örnek: Ø20 pirinç ≈ 2,66 kg/m">
                <FormattedNumberInput
                  maxVal={10000}
                  value={catalog}
                  onChange={(n: number) => setCatalog(n)}
                  aria-label="Katalogdaki değer (kg/m)"
                  placeholder="ör. 2,66"
                  className={`${ERP_FIELD} tabular-nums pr-14`}
                />
              </UnitField>
            </div>
            {chart > 0 && (
              <p className={calcCls}>
                Cetvele yazılacak: <strong className="text-[var(--color-text-primary)]">{fmtNum3(chart)} kg/m</strong>
              </p>
            )}
          </>
        )}

        {way === "WEIGHED" && (
          <>
            <p className={mutedCls}>Bir boyu tarttıysan ya da satıcı boy ağırlığını verdiyse yaz; 1 metresi bulunur.</p>
            {barLengthMm > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <UnitField
                    label={`1 boy (${fmtNum(barLengthMm)} mm) ağırlığı`}
                    unit="kg"
                    hint="Boy uzunluğu maliyet ayarlarından"
                  >
                    <FormattedNumberInput
                      maxVal={10000}
                      value={kg}
                      onChange={(n: number) => setKg(n)}
                      aria-label="1 boy ağırlığı (kg)"
                      placeholder="ör. 19,875"
                      className={`${ERP_FIELD} tabular-nums pr-10`}
                    />
                  </UnitField>
                </div>
                {chart > 0 && (
                  <p className={calcCls}>
                    {fmtNum3(kg)} kg ÷ {fmtUpTo3(meters)} m ={" "}
                    <strong className="text-[var(--color-text-primary)]">{fmtNum3(chart)} kg/m</strong>
                  </p>
                )}
              </>
            ) : (
              <p className={warnCls}>Maliyet ayarlarında boy uzunluğu yok — önce orada gir.</p>
            )}
          </>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={!(chart > 0)}
          onClick={() => {
            onApply(chart);
            onClose();
          }}
          className="erp-btn-primary px-3 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cetvele yaz
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2 py-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
        >
          Vazgeç
        </button>
      </div>
    </div>
  );
}

const ZONE_STYLE = {
  empty: { label: "Fiyat yok", pill: "bg-[var(--color-input)] text-[var(--color-text-secondary)]", dot: "bg-slate-400" },
  loss: { label: "Zarar", pill: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300", dot: "bg-rose-500" },
  belowMin: { label: "Min altı", pill: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300", dot: "bg-rose-500" },
  minMid: { label: "Min – orta", pill: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", dot: "bg-amber-500" },
  midMax: { label: "Orta – maks", pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", dot: "bg-emerald-500" },
  aboveMax: { label: "Maks üstü", pill: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", dot: "bg-sky-500" },
} as const;

type LineEditorProps = {
  rows: Row[];
  breakdowns: any[];
  expandedRows: Set<number>;
  currency: string;
  exchangeRate: number | null;
  costSettings: CostCalculationParams;
  paymentTermDays: number;
  productStocks: SearchableProduct[];
  selectedParty: CariPartyOption | null;
  customerParts?: CustomerPartOption[];
  onUpdateRow: (i: number, patch: Partial<Row>) => void;
  onClearStock: (i: number) => void;
  onApplyStock: (i: number, stock: SearchableProduct) => void;
  onToggleExpand: (i: number) => void;
  onRemoveRow: (i: number) => void;
};

export default function LineEditor({
  rows,
  breakdowns,
  expandedRows,
  currency,
  exchangeRate,
  costSettings,
  paymentTermDays,
  productStocks,
  selectedParty,
  customerParts = [],
  onUpdateRow,
  onClearStock,
  onApplyStock,
  onToggleExpand,
  onRemoveRow,
}: LineEditorProps) {
  const confirm = useConfirm();
  const [calcRow, setCalcRow] = React.useState<number | null>(null);
  const [chartRow, setChartRow] = React.useState<number | null>(null);
  const inputCls = ERP_FIELD;
  const numCls = `${inputCls} tabular-nums`;
  const labelCls =
    "text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-col gap-1.5";
  const fmtMoney = fmtQuoteMoney;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
          Teklif Kalemleri
        </h4>
      </div>

      <div className="overflow-x-auto rounded-xl erp-table-wrap">
        <table className="w-full min-w-[1000px] table-fixed text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 dark:bg-[var(--color-input)] dark:text-slate-400">
            <tr>
              <th className="whitespace-nowrap p-2 font-medium w-24 text-center">
                Satır
              </th>
              <th className="whitespace-nowrap p-3 font-medium w-[18%] min-w-[130px]">
                Stok Kodu
              </th>
              <th className="whitespace-nowrap p-3 font-medium w-[30%] min-w-[220px]">
                Ürün / İş Açıklaması
              </th>
              <th className="whitespace-nowrap p-3 font-medium min-w-[140px]">
                Malzeme Tipi
              </th>
              <th className="whitespace-nowrap p-3 font-medium w-24">Adet</th>
              <th className="whitespace-nowrap p-3 font-medium w-32">
                Birim Fiyat
              </th>
              <th className="whitespace-nowrap w-16 p-3 text-center">Detay</th>
              <th className="whitespace-nowrap w-14 p-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {rows.map((r, i) => {
              const bd = breakdowns[i];
              const rate =
                currency !== "TRY" && exchangeRate ? exchangeRate : 1;
              const currencyUnitCost = bd.unitCost / rate;
              const levels = priceLevels(currencyUnitCost, costSettings, paymentTermDays);
              const bp = barPlan(
                bd.stockLengthMm,
                Number(r.quantity) || 0,
                costSettings.defaultBarLengthMm,
                costSettings.barSafetyMarginMm,
                Number(r.materialChart) || 0,
              );
              const bpSteps = barPlanSteps(bp);
              const [lvMin, lvMid, lvMax] = levels;
              const price = r.unitPrice;
              const isLossRisk = isPriceBelowCost(price, currencyUnitCost);
              const isBelowTarget = price > 0 && !isLossRisk && price < lvMin.price - 0.005;
              const isSafeZone = price > 0 && !isLossRisk && !isBelowTarget && currencyUnitCost > 0;
              const isPirinc = r.materialType === "PIRINC";
              const isExpanded = expandedRows.has(i);

              const unitLabor =
                r.quantity > 0 ? bd.totalLabor / r.quantity / rate : 0;
              const unitMaterial =
                r.quantity > 0 ? bd.totalGrossMaterial / r.quantity / rate : 0;
              const unitScrap =
                r.quantity > 0 ? bd.scrapRefund / r.quantity / rate : 0;
              const unitPlating = r.platingCost / rate;
              const scrapNote = bd.scrapSkippedNoNet
                ? "net girilmedi"
                : bd.scrapNetExceedsGross
                  ? "net brütten büyük"
                  : unitScrap > 0
                    ? undefined
                    : "talaş yok";
              const costParts: { label: string; value: number; minus: boolean; note?: string }[] = [
                { label: "İşçilik", value: unitLabor, minus: false },
                { label: "Malzeme", value: unitMaterial, minus: false },
                ...(isPirinc ? [{ label: "Talaş iadesi", value: unitScrap, minus: true, note: scrapNote }] : []),
                ...(unitPlating > 0 ? [{ label: "Kaplama", value: unitPlating, minus: false }] : []),
              ];

              const vadePercent =
                (paymentTermDays / 30) * costSettings.vadeMarkupPercentPerMonth;
              const vadeMultiplier = vadeMarkupMultiplier(
                paymentTermDays,
                costSettings.vadeMarkupPercentPerMonth,
              );

              const priceExVade = vadeMultiplier > 0 ? price / vadeMultiplier : price;
              const realProfit = priceExVade - currencyUnitCost;
              const realProfitPct = currencyUnitCost > 0 ? (realProfit / currencyUnitCost) * 100 : 0;
              const zone: keyof typeof ZONE_STYLE =
                price <= 0
                  ? "empty"
                  : isLossRisk
                    ? "loss"
                    : isBelowTarget
                      ? "belowMin"
                      : price < lvMid.price - 0.005
                        ? "minMid"
                        : price <= lvMax.price + 0.005
                          ? "midMax"
                          : "aboveMax";
              const zoneText = {
                empty: "Birim fiyat yazın ya da bir seviyedeki düğmeye basın.",
                loss: `Fiyat çıplak maliyetin (${fmtMoney(currencyUnitCost, currency)}) altında — bu fiyatla teklif kaydedilmez.`,
                belowMin: `Minimum kârın (%${fmtPct(lvMin.percent)} · ${fmtMoney(lvMin.price, currency)}) altında — kaydedilir, ama taban fiyatın altındasın.`,
                minMid: "Min ile orta arasında.",
                midMax: "Orta ile maks arasında.",
                aboveMax: "Maksimum kârın üstünde.",
              }[zone];
              const zs = ZONE_STYLE[zone];
              const span0 = Math.max(lvMax.price - currencyUnitCost, 0.01);
              const lo = Math.min(currencyUnitCost - span0 * 0.18, price > 0 ? price - span0 * 0.04 : Infinity);
              const hi = Math.max(lvMax.price + span0 * 0.18, price > 0 ? price + span0 * 0.04 : -Infinity);
              const pos = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
              const zones = [
                { key: "loss", from: lo, to: currencyUnitCost, label: "Zarar", bg: "bg-rose-500" },
                { key: "belowMin", from: currencyUnitCost, to: lvMin.price, label: "Min altı", bg: "bg-orange-500" },
                { key: "minMid", from: lvMin.price, to: lvMid.price, label: "Min – orta", bg: "bg-amber-400" },
                { key: "midMax", from: lvMid.price, to: lvMax.price, label: "Orta – maks", bg: "bg-emerald-500" },
                { key: "aboveMax", from: lvMax.price, to: hi, label: "Maks üstü", bg: "bg-sky-500" },
              ] as const;
              const bounds = [
                { name: "maliyet", value: currencyUnitCost },
                { name: "min", value: lvMin.price },
                { name: "orta", value: lvMid.price },
                { name: "maks", value: lvMax.price },
              ];
              const toNext = price > 0 ? levels.filter((lv) => lv.price - price > 0.005) : [];
              const pricePos = Math.max(7, Math.min(93, pos(price)));

              return (
                <React.Fragment key={i}>
                  <tr
                    className={`bg-[var(--color-panel)] transition-colors ${isLossRisk ? "bg-rose-50/50 dark:bg-rose-950/20" : "hover:bg-slate-50/50 dark:hover:bg-white/[0.02]"}`}
                  >
                    <td className="whitespace-nowrap p-2 text-center text-xs font-semibold text-slate-400">
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={r.lineNo || ""}
                        onChange={(e) =>
                          onUpdateRow(i, { lineNo: Number(e.target.value) })
                        }
                        className="erp-field w-full rounded-lg px-1.5 py-2 text-center font-mono text-sm tabular-nums outline-none transition [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <StockCombobox
                        products={productStocks}
                        selectedId={r.materialId || ""}
                        selectedCode={r.productCode || ""}
                        onSelect={(stock) => onApplyStock(i, stock)}
                        onClear={() => onClearStock(i)}
                        inputClassName={inputCls}
                        customerParts={customerParts}
                        partyId={selectedParty?.id ?? null}
                        required
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <input
                        value={r.description}
                        readOnly
                        tabIndex={-1}
                        placeholder="Stok seçince dolar"
                        className={readOnlyCls}
                        required
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <select
                        value={r.materialType}
                        onChange={(e) =>
                          onUpdateRow(i, { materialType: e.target.value })
                        }
                        className={`${inputCls} ${
                          r.materialType
                            ? ""
                            : "border-amber-400 text-amber-600 dark:border-amber-500/60 dark:text-amber-400"
                        }`}
                        aria-invalid={!r.materialType}
                      >
                        <option value="">Seçiniz…</option>
                        {MATERIAL_TYPES.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <FormattedNumberInput
                        maxVal={10000000}
                        value={r.quantity}
                        onChange={(num: number) =>
                          onUpdateRow(i, { quantity: num })
                        }
                        className={numCls}
                      />
                    </td>
                    <td className="whitespace-nowrap p-3 relative">
                      <div className="relative">
                        <FormattedNumberInput
                          maxVal={10000000}
                          value={r.unitPrice}
                          onChange={(num: number) =>
                            onUpdateRow(i, { unitPrice: num })
                          }
                          className={`${numCls} pr-8 ${
                            isLossRisk
                              ? "border-rose-400 bg-rose-50 text-rose-900 focus:border-rose-500 dark:border-rose-500/50 dark:bg-rose-950/30 dark:text-rose-200"
                              : isBelowTarget
                                ? "border-amber-400 bg-amber-50 text-amber-950 focus:border-amber-500 dark:border-amber-500/50 dark:bg-amber-950/30 dark:text-amber-100"
                                : isSafeZone
                                  ? "border-emerald-400/70 bg-emerald-50/40 dark:border-emerald-500/40 dark:bg-emerald-950/20"
                                  : ""
                          }`}
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-slate-400">
                          {currency}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap p-3 text-center">
                      <button
                        type="button"
                        onClick={() => onToggleExpand(i)}
                        title="Maliyet ve Hesaplama Detayları"
                        className={`inline-flex items-center justify-center p-2 rounded-lg transition-colors ${isExpanded ? "bg-sky-500 text-white dark:bg-sky-500/30 dark:text-sky-300" : "bg-sky-50 text-sky-600 hover:bg-sky-100 dark:bg-sky-500/10 dark:text-sky-400 dark:hover:bg-sky-500/20"}`}
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    </td>
                    <td className="whitespace-nowrap p-2 text-center">
                      {rows.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => onRemoveRow(i)}
                          title="Kalemi sil"
                          aria-label="Kalemi sil"
                          className="inline-flex items-center justify-center rounded-lg p-2 text-rose-500 transition hover:bg-rose-100 hover:text-rose-600 dark:text-rose-400/80 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="h-8 w-8" />
                      )}
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-sky-50/30 dark:bg-zinc-900/50 border-b border-sky-100 dark:border-white/5">
                      <td colSpan={8} className="p-4">
                        <div className="rounded-xl border border-sky-300/70 bg-sky-100/60 p-5 shadow-sm dark:border-white/[0.05] dark:bg-zinc-950">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <h5 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-primary)]">
                              <Settings className="h-4 w-4 text-[var(--color-text-muted)]" />
                              Kalem {i + 1} · Mühendislik ve maliyet
                            </h5>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                title="Stok kartındaki çapraz koddan gelir — burada değiştirilmez"
                                className="inline-flex h-8 cursor-default items-center gap-1.5 rounded-lg border border-dashed border-[var(--color-border-strong)] px-2.5 text-xs text-[var(--color-text-secondary)]"
                              >
                                {selectedParty?.partyType === "TEDARIKCI" ? "Tedarikçi kodu" : "Müşteri kodu"}:
                                <strong className="font-medium text-[var(--color-text-primary)]">
                                  {r.partyProductCode || "—"}
                                </strong>
                              </span>
                              {r.technicalDrawing ? (
                                <span className="inline-flex h-8 items-center gap-2 rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-panel)] px-2.5 text-xs">
                                  <FileUp className="h-4 w-4 text-emerald-500" />
                                  <span className="text-[var(--color-text-primary)]">Teknik resim yüklendi</span>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ok = await confirm({
                                        title: "Teknik resim silinsin mi?",
                                        message: `Kalem ${i + 1} için yüklenen teknik resim kaldırılır. Bu işlem geri alınamaz.`,
                                        confirmLabel: "Resmi sil",
                                        tone: "danger",
                                      });
                                      if (ok) onUpdateRow(i, { technicalDrawing: null });
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-rose-500 hover:text-rose-600 dark:text-rose-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Sil
                                  </button>
                                </span>
                              ) : (
                                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[var(--color-border-strong)] px-2.5 text-xs text-[var(--color-text-secondary)] transition hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300">
                                  <FileUp className="h-4 w-4" />
                                  Teknik resim yükle
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const reader = new FileReader();
                                      reader.onloadend = () =>
                                        onUpdateRow(i, { technicalDrawing: reader.result as string });
                                      reader.readAsDataURL(file);
                                      e.target.value = "";
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          </div>

                          <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <div className="rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-4">
                              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                                Üretim
                              </p>
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <UnitField label="İşleme süresi" unit="sn">
                                  <FormattedNumberInput
                                    maxVal={10000}
                                    value={r.processingTime}
                                    onChange={(num: number) => onUpdateRow(i, { processingTime: num })}
                                    className={`${numCls} pr-10`}
                                  />
                                </UnitField>
                                <UnitField label="İşlenmiş boy" unit="mm" hint="Resimdeki net boy">
                                  <FormattedNumberInput
                                    maxVal={10000}
                                    value={r.partLength}
                                    onChange={(num: number) => onUpdateRow(i, { partLength: num })}
                                    className={`${numCls} pr-10`}
                                  />
                                </UnitField>
                                <UnitField label="Kesme payı" unit="mm">
                                  <FormattedNumberInput
                                    maxVal={100}
                                    value={r.cuttingAllowanceMm}
                                    onChange={(num: number) => onUpdateRow(i, { cuttingAllowanceMm: num })}
                                    className={`${numCls} pr-10`}
                                  />
                                </UnitField>
                              </div>
                              <p className="mt-3 text-xs tabular-nums text-[var(--color-text-secondary)]">
                                Toplam parça boyu (kesme payı dahil) = {fmtNum(r.partLength)} mm + {fmtNum(bd.cuttingAllowanceMm)} mm ={" "}
                                <strong className="text-[var(--color-text-primary)]">{fmtNum(bd.stockLengthMm)} mm</strong>
                              </p>
                            </div>

                            <div className="rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-4">
                              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                                Malzeme
                              </p>
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="flex min-w-0 flex-col gap-1.5">
                                  <UnitField label="Cetvel" unit="kg/m">
                                    <FixedDecimalInput
                                      decimals={3}
                                      maxVal={10000}
                                      value={r.materialChart}
                                      onChange={(num: number) => onUpdateRow(i, { materialChart: num })}
                                      className={`${numCls} pr-14`}
                                    />
                                  </UnitField>
                                  {chartRow !== i ? (
                                    <button
                                      type="button"
                                      onClick={() => setChartRow(i)}
                                      className="inline-flex w-fit items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400"
                                    >
                                      <Calculator className="h-3.5 w-3.5" />
                                      Cetveli bilmiyorsan hesapla
                                    </button>
                                  ) : (
                                    <span className="inline-flex w-fit items-center gap-1 text-xs text-[var(--color-text-muted)]">
                                      <Calculator className="h-3.5 w-3.5" />
                                      Hesap aşağıda açık
                                    </span>
                                  )}
                                </div>
                                <UnitField label="Kg fiyatı" unit="TL">
                                  <FormattedNumberInput
                                    maxVal={1000000}
                                    value={r.materialKgPrice}
                                    onChange={(num: number) => onUpdateRow(i, { materialKgPrice: num })}
                                    className={`${numCls} pr-10`}
                                  />
                                </UnitField>
                                <UnitField label="Kaplama / adet" unit="TL">
                                  <FormattedNumberInput
                                    maxVal={1000000}
                                    value={r.platingCost}
                                    onChange={(num: number) => onUpdateRow(i, { platingCost: num })}
                                    className={`${numCls} pr-10`}
                                  />
                                </UnitField>
                              </div>
                              {chartRow === i && (
                                <ChartFinder
                                  materialType={r.materialType}
                                  currentChart={Number(r.materialChart) || 0}
                                  barLengthMm={costSettings.defaultBarLengthMm}
                                  onApply={(chart) => onUpdateRow(i, { materialChart: chart })}
                                  onClose={() => setChartRow(null)}
                                />
                              )}
                              <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                                {[
                                  { label: "1 metre", kg: Number(r.materialChart) || 0 },
                                  {
                                    label: `1 boy · ${fmtNum(costSettings.defaultBarLengthMm)} mm`,
                                    kg: ((Number(r.materialChart) || 0) * costSettings.defaultBarLengthMm) / 1000,
                                  },
                                  { label: `1 adet · ${fmtNum(bd.stockLengthMm)} mm`, kg: bd.baseGrossWeightGr / 1000, gr: true },
                                ].map((t) => (
                                  <div
                                    key={t.label}
                                    className={`rounded-lg border px-2.5 py-2 ${
                                      t.gr
                                        ? "border-[var(--color-panel-border)] bg-[var(--color-input)]"
                                        : "border-[var(--color-panel-border)]"
                                    }`}
                                  >
                                    <p className="text-[11px] text-[var(--color-text-muted)]">{t.label}</p>
                                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                                      {t.gr ? `${fmtNum(t.kg * 1000)} gr` : `${fmtNum3(t.kg)} kg`}
                                    </p>
                                    {Number(r.materialKgPrice) > 0 && (
                                      <p className="text-[11px] text-[var(--color-text-muted)]">
                                        {fmtMoney(t.kg * Number(r.materialKgPrice), "TRY")}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-[var(--color-input)] px-3 py-2 text-xs tabular-nums">
                                <span className="text-[var(--color-text-secondary)]">
                                  Toplam hammadde = {fmtNum(bd.baseGrossWeightGr)} gr × {fmtNum(Number(r.quantity) || 0)} adet ={" "}
                                  <strong className="text-sm text-teal-700 dark:text-teal-400">
                                    {fmtNum((bd.baseGrossWeightGr * (Number(r.quantity) || 0)) / 1000)} kg
                                  </strong>
                                </span>
                              </div>
                              {bp.bars > 0 ? (
                                <div className="mt-2 rounded-lg border border-teal-500/30 bg-teal-500/[0.06] px-3 py-2 text-xs tabular-nums text-[var(--color-text-secondary)]">
                                  <p className="font-medium text-[var(--color-text-primary)]">
                                    Alınacak hammadde ={" "}
                                    <strong className="text-sm text-teal-700 dark:text-teal-400">
                                      {fmtNum(bp.bars)} boy · {fmtNum(bp.purchaseKg)} kg
                                    </strong>
                                  </p>
                                  <p className="mt-0.5">
                                    {fmtNum(bp.barLengthMm)} mm çubuk − {fmtNum(costSettings.barSafetyMarginMm)} mm fener payı ={" "}
                                    {fmtNum(bp.usableMm)} mm
                                  </p>
                                  <p className="mt-0.5">{bpSteps.pieceStep}</p>
                                  <p className="mt-0.5">{bpSteps.barStep}</p>
                                </div>
                              ) : bd.stockLengthMm > 0 && bp.piecesPerBar === 0 ? (
                                <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                                  Toplam parça boyu ({fmtNum(bd.stockLengthMm)} mm) çubuğun kullanılabilir boyundan ({fmtNum(bp.usableMm)} mm) uzun.
                                </p>
                              ) : null}

                              {isPirinc && (
                                <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[var(--color-panel-border)] pt-3 sm:grid-cols-2">
                                  <UnitField label="Talaş iadesi" unit="TL/kg">
                                    <FormattedNumberInput
                                      maxVal={1000000}
                                      value={r.scrapKgPrice}
                                      onChange={(num: number) => onUpdateRow(i, { scrapKgPrice: num })}
                                      className={`${numCls} pr-14`}
                                    />
                                  </UnitField>
                                  <div className="flex min-w-0 flex-col gap-1.5">
                                    <UnitField label="İşlenmiş net ağırlık" unit="gr">
                                      <FormattedNumberInput
                                        maxVal={1000000}
                                        value={r.netMachinedWeightGr}
                                        onChange={(num: number) => onUpdateRow(i, { netMachinedWeightGr: num })}
                                        className={`${numCls} pr-10`}
                                      />
                                    </UnitField>
                                    {calcRow !== i ? (
                                      <button
                                        type="button"
                                        onClick={() => setCalcRow(i)}
                                        className="inline-flex w-fit items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400"
                                      >
                                        <Calculator className="h-3.5 w-3.5" />
                                        {r.netWeightCalc ? "Hesaplayıcıyı aç — girdiklerin duruyor" : "Bilmiyorsan resimden hesapla"}
                                      </button>
                                    ) : (
                                      <span className="inline-flex w-fit items-center gap-1 text-xs text-[var(--color-text-muted)]">
                                        <Calculator className="h-3.5 w-3.5" />
                                        Hesaplayıcı aşağıda açık
                                      </span>
                                    )}
                                  </div>
                                  {bd.scrapSkippedNoNet ? (
                                    <p className="text-xs font-medium text-amber-700 sm:col-span-2 dark:text-amber-400">
                                      Net girilmedi — talaş iadesi düşülmedi.
                                    </p>
                                  ) : bd.scrapNetExceedsGross ? (
                                    <p className="text-xs font-medium text-rose-600 sm:col-span-2 dark:text-rose-400">
                                      Net ağırlık ({fmtNum(Number(r.netMachinedWeightGr) || 0)} gr), 1 adet brütten (
                                      {fmtNum(bd.baseGrossWeightGr)} gr) büyük olamaz — cetvel, işlenmiş boy ya da net ağırlıktan
                                      biri yanlış. Talaş iadesi düşülmedi.
                                    </p>
                                  ) : (
                                    <div className="space-y-0.5 text-xs tabular-nums text-[var(--color-text-secondary)] sm:col-span-2">
                                      <p>
                                        Talaş = {fmtNum(bd.baseGrossWeightGr)} gr − {fmtNum(Number(r.netMachinedWeightGr) || 0)} gr ={" "}
                                        {fmtNum(bd.unitSwarfGr)} gr / adet
                                      </p>
                                      <p>
                                        İade = {fmtNum3(bd.unitSwarfGr / 1000)} kg
                                        {costSettings.brassScrapCoefficient ? ` × ${fmtNum(1 + costSettings.brassScrapCoefficient / 100)} katsayı` : ""} ×{" "}
                                        {fmtNum(Number(r.scrapKgPrice) || 0)} TL/kg ={" "}
                                        <strong className="text-emerald-600 dark:text-emerald-400">
                                          {fmtMoney(unitScrap, currency)} / adet
                                        </strong>
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {isPirinc && calcRow === i && (
                            <div className="mb-5">
                              <NetWeightCalculator
                                partLength={Number(r.partLength) || 0}
                                initial={r.netWeightCalc}
                                onChange={(s) => onUpdateRow(i, { netWeightCalc: s })}
                                onApply={(gr) => onUpdateRow(i, { netMachinedWeightGr: gr })}
                                onClose={() => setCalcRow(null)}
                              />
                            </div>
                          )}

                          <div className="rounded-2xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-5">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                              <h6 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                                Fiyat kararı
                              </h6>
                              <span className="text-xs text-[var(--color-text-muted)]">
                                {paymentTermDays > 0
                                  ? `Vade ${paymentTermDays} gün · fiyatlara +%${fmtPct(vadePercent)} dahil`
                                  : "Peşin · vade farkı yok"}
                              </span>
                            </div>

                            <div className="mb-4 flex flex-wrap items-end gap-3">
                              <label className={labelCls}>
                                Adet
                                <FormattedNumberInput
                                  maxVal={10000000}
                                  value={r.quantity}
                                  onChange={(num: number) => onUpdateRow(i, { quantity: num })}
                                  className={`${numCls} w-32`}
                                />
                              </label>
                              <label className={labelCls}>
                                Birim fiyat
                                <span className="relative">
                                  <FormattedNumberInput
                                    maxVal={10000000}
                                    value={r.unitPrice}
                                    onChange={(num: number) => onUpdateRow(i, { unitPrice: num })}
                                    className={`${numCls} w-44 pr-12 text-base font-semibold`}
                                  />
                                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-[var(--color-text-muted)]">
                                    {currency}
                                  </span>
                                </span>
                              </label>
                              {r.quantity > 0 && price > 0 && (
                                <p className="pb-2 text-sm text-[var(--color-text-secondary)]">
                                  Kalem toplamı{" "}
                                  <strong className="tabular-nums text-[var(--color-text-primary)]">
                                    {fmtMoney(r.quantity * price, currency)}
                                  </strong>
                                </p>
                              )}
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                              <div className="flex flex-col rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-input)] p-4">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                                  Toplam maliyet
                                </p>
                                <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--color-text-primary)]">
                                  {fmtMoney(currencyUnitCost * vadeMultiplier, currency)}
                                </p>
                                <p className="text-[11px] text-[var(--color-text-muted)]">
                                  {paymentTermDays > 0 ? `birim · vade dahil (${paymentTermDays} gün)` : "birim · peşin"}
                                </p>
                                <dl className="mt-3 space-y-1 border-t border-[var(--color-panel-border)] pt-2 text-xs">
                                  {costParts.map((p) => (
                                    <div
                                      key={p.label}
                                      className={`flex justify-between gap-2 ${
                                        p.note
                                          ? "text-amber-700 dark:text-amber-400"
                                          : p.minus
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-[var(--color-text-secondary)]"
                                      }`}
                                    >
                                      <dt>{p.label}</dt>
                                      <dd className="tabular-nums">
                                        {p.note ? (
                                          <>düşülmedi · {p.note}</>
                                        ) : (
                                          <>
                                            {p.minus ? "−" : ""}
                                            {fmtMoney(p.value, currency)}
                                          </>
                                        )}
                                      </dd>
                                    </div>
                                  ))}
                                  <div className="flex justify-between gap-2 border-t border-[var(--color-panel-border)] pt-1 font-semibold text-[var(--color-text-primary)]">
                                    <dt>Çıplak maliyet</dt>
                                    <dd className="tabular-nums">{fmtMoney(currencyUnitCost, currency)}</dd>
                                  </div>
                                  {paymentTermDays > 0 && (
                                    <div className="flex justify-between gap-2 text-[var(--color-text-secondary)]">
                                      <dt>Vade farkı · %{fmtPct(vadePercent)}</dt>
                                      <dd className="tabular-nums">+{fmtMoney(currencyUnitCost * (vadeMultiplier - 1), currency)}</dd>
                                    </div>
                                  )}
                                </dl>
                              </div>

                              {levels.map((lv) => {
                                const selected = price > 0 && Math.abs(price - lv.price) < 0.006;
                                const lvProfit = Math.round(lv.price * 100) / 100 / vadeMultiplier - currencyUnitCost;
                                return (
                                  <div
                                    key={lv.key}
                                    className={`flex flex-col rounded-xl border p-4 transition-colors ${
                                      selected
                                        ? "border-sky-500 ring-1 ring-sky-500/40"
                                        : "border-[var(--color-panel-border)]"
                                    } ${lv.key === "mid" ? "bg-sky-500/[0.04] dark:bg-sky-400/[0.06]" : ""}`}
                                  >
                                    <p className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                                      <span>
                                        {lv.label} kâr · %{fmtPct(lv.percent)}
                                      </span>
                                      {lv.key === "mid" && (
                                        <span className="normal-case tracking-normal text-sky-600 dark:text-sky-400">ortalama</span>
                                      )}
                                    </p>
                                    <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--color-text-primary)]">
                                      {fmtMoney(lv.price, currency)}
                                    </p>
                                    <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                                      Adet başına edilen kâr:{" "}
                                      <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                        +{fmtMoney(lvProfit, currency)}
                                      </span>
                                    </p>
                                    <button
                                      type="button"
                                      disabled={currencyUnitCost <= 0}
                                      onClick={() => onUpdateRow(i, { unitPrice: Math.round(lv.price * 100) / 100 })}
                                      className={`mt-3 h-8 w-full rounded-lg border text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                        selected
                                          ? "border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                                          : "border-[var(--color-panel-border)] text-[var(--color-text-secondary)] hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                                      }`}
                                    >
                                      {selected ? "✓ Birim fiyatta" : "Birim fiyata yaz"}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="mt-3 rounded-xl border border-[var(--color-panel-border)] p-4">
                              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${zs.pill}`}>
                                    <span className={`h-2 w-2 rounded-full ${zs.dot}`} />
                                    {zs.label}
                                  </span>
                                  <span className="text-sm text-[var(--color-text-secondary)]">
                                    {price > 0 ? (
                                      <>
                                        Bu fiyatla adet başına {realProfit < 0 ? "zarar" : "edilen kâr"}:{" "}
                                        <strong className={`tabular-nums ${realProfit < 0 ? "text-rose-600 dark:text-rose-400" : "text-[var(--color-text-primary)]"}`}>
                                          {fmtMoney(Math.abs(realProfit), currency)}
                                        </strong>
                                        <span className="tabular-nums"> · maliyete göre %{fmtPct(Math.abs(realProfitPct))}</span>
                                      </>
                                    ) : (
                                      "Henüz birim fiyat yok."
                                    )}
                                  </span>
                                </div>
                                {price > 0 && (
                                  <span className="text-xs tabular-nums text-[var(--color-text-secondary)]">
                                    {toNext.length > 0
                                      ? toNext
                                          .map((lv) => `${{ min: "Min'e", mid: "Ortaya", max: "Maksa" }[lv.key]} +${fmtMoney(lv.price - price, currency)}`)
                                          .join(" · ")
                                      : price - lvMax.price < 0.006
                                        ? "Tam maks seviyesinde"
                                        : `Maksın ${fmtMoney(price - lvMax.price, currency)} üstünde`}
                                  </span>
                                )}
                              </div>

                              {currencyUnitCost > 0 && (
                                <div className="mx-1 mb-1 mt-10" aria-hidden>
                                  <div className="relative">
                                    {price > 0 && (
                                      <>
                                        <div className="absolute bottom-full mb-1 -translate-x-1/2" style={{ left: `${pricePos}%`, zIndex: 2 }}>
                                          <div className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums text-white shadow-sm ${zs.dot}`}>
                                            {fmtMoney(price, currency)}
                                          </div>
                                        </div>
                                        <div
                                          className="absolute w-0.5 -translate-x-1/2 rounded-full"
                                          style={{
                                            left: `${pos(price)}%`,
                                            top: -4,
                                            bottom: -4,
                                            zIndex: 1,
                                            background: "var(--color-text-primary)",
                                          }}
                                        />
                                      </>
                                    )}
                                    <div className="flex h-6 overflow-hidden rounded-md">
                                      {zones.map((z) => {
                                        const w = pos(z.to) - pos(z.from);
                                        const active = price > 0 && z.key === zone;
                                        return (
                                          <div
                                            key={z.key}
                                            className={`flex h-full shrink-0 items-center justify-center ${z.bg}`}
                                            style={{ width: `${w}%`, opacity: active || price <= 0 ? 1 : 0.28 }}
                                          >
                                            {w > 12 && (
                                              <span className={`truncate px-1 text-[11px] font-semibold ${z.key === "minMid" ? "text-amber-950" : "text-white"}`}>
                                                {z.label}
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="relative mt-1.5 h-9">
                                    {bounds.map((b) => (
                                      <div key={b.name} className="absolute -translate-x-1/2 text-center" style={{ left: `${pos(b.value)}%` }}>
                                        <div className="mx-auto h-1.5 w-px bg-[var(--color-text-muted)]" />
                                        <div className="text-[11px] font-semibold tabular-nums text-[var(--color-text-primary)]">
                                          {fmtMoney(b.value, currency)}
                                        </div>
                                        <div className="text-[10px] text-[var(--color-text-muted)]">{b.name}</div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {(zone === "loss" || zone === "belowMin" || zone === "empty") && (
                                <p className={`mt-2 text-xs ${zone === "empty" ? "text-[var(--color-text-secondary)]" : "text-rose-600 dark:text-rose-400"}`}>
                                  {zoneText}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
