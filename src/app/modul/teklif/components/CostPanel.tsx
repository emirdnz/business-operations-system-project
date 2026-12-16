"use client";

import React, { useState } from "react";
import { Ship, Package } from "lucide-react";
import { fmtQuoteMoney } from "@/lib/quote-calc";
import { type CostCalculationParams } from "@/lib/cost-settings-shared";
import { EXPENSE_FIELDS, type ExpenseAmounts } from "@/lib/export-expenses";
import { ERP_FIELD } from "@/lib/ui-classes";

export type MaterialNeedRow = {
  key: string;
  label: string;
  materialType: string;
  totalKg: number;
  kgPrice: number;
  totalCost: number;
  bars: number;
  purchaseKg: number;
  purchaseCost: number;
};

export type QuoteExpenses = ExpenseAmounts;

type CostPanelProps = {
  currency: string;
  exchangeRate: number | null;
  taxRate: number;
  onTaxRateChange: (val: number) => void;
  costSettings: CostCalculationParams;
  grandTotalExclTax: number;
  taxAmount: number;
  grandTotalInclTax: number;
  grandTotalExclTaxTry: number;
  taxAmountTry: number;
  grandTotalInclTaxTry: number;
  expenses: QuoteExpenses;
  onExpenseChange: (patch: Partial<QuoteExpenses>) => void;
  expensesExclTax: number;
  materialNeeds: MaterialNeedRow[];
};

function fmtKg(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

function fmtN(n: number, d = 1) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: d }).format(n);
}

export default function CostPanel({
  currency,
  exchangeRate,
  taxRate,
  onTaxRateChange,
  costSettings,
  grandTotalExclTax,
  taxAmount,
  grandTotalInclTax,
  grandTotalExclTaxTry,
  taxAmountTry,
  grandTotalInclTaxTry,
  expenses,
  onExpenseChange,
  expensesExclTax,
  materialNeeds,
}: CostPanelProps) {
  const expenseSumTry =
    expenses.freightCostTry + expenses.insuranceCostTry + expenses.customsCostTry;
  const [expensesOpen, setExpensesOpen] = useState(expenseSumTry > 0);
  const hasExpenses = expenseSumTry > 0;
  const fxMissing = currency !== "TRY" && !(exchangeRate && exchangeRate > 0);

  const totalBars = materialNeeds.reduce((s, m) => s + m.bars, 0);
  const totalPurchaseKg = materialNeeds.reduce((s, m) => s + m.purchaseKg, 0);
  const totalPurchaseCost = materialNeeds.reduce((s, m) => s + m.purchaseCost, 0);

  return (
    <div className="space-y-5 border-t border-slate-200 pt-6 dark:border-[var(--color-panel-border)]">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="w-full space-y-5 lg:max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Genel KDV Oranı:</span>
            <select
              name="taxRate"
              value={taxRate}
              onChange={(e) => onTaxRateChange(Number(e.target.value))}
              className={`${ERP_FIELD} w-auto px-3 py-1.5 text-xs font-medium`}
            >
              {costSettings.taxRateOptions.map((opt, idx) => (
                <option key={`${opt.rate}-${idx}`} value={opt.rate}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {materialNeeds.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-[var(--color-panel-border)]">
              <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[var(--color-panel-border)] dark:bg-white/[0.03]">
                <Package className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-zinc-300">
                  Hammadde Tedarik İhtiyacı
                </h4>
                <span className="ml-auto text-[10px] text-slate-400 dark:text-zinc-500">
                  {fmtN(costSettings.defaultBarLengthMm, 0)} mm boy · fener payı {fmtN(costSettings.barSafetyMarginMm, 0)} mm · KDV
                  hariç
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/60 text-[10px] uppercase tracking-wide text-slate-400 dark:bg-white/[0.02] dark:text-zinc-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Malzeme</th>
                      <th className="px-3 py-2 text-right font-medium">Alınacak</th>
                      <th className="px-3 py-2 text-right font-medium">Ağırlık</th>
                      <th className="px-3 py-2 text-right font-medium">KG fiyatı</th>
                      <th className="px-3 py-2 text-right font-medium">Tutar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {materialNeeds.map((m) => (
                      <tr key={m.key}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-700 dark:text-zinc-200">{m.label}</div>
                          <div className="text-[10px] text-slate-400 dark:text-zinc-500">{m.materialType}</div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-sm font-bold tabular-nums text-teal-700 dark:text-teal-400">
                          {m.bars > 0 ? `${fmtN(m.bars, 0)} boy` : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-600 dark:text-zinc-300">
                          {m.bars > 0 ? `${fmtKg(m.purchaseKg)} kg` : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-500 dark:text-zinc-400">
                          {fmtQuoteMoney(m.kgPrice, "TRY")}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
                          {m.bars > 0 ? fmtQuoteMoney(m.purchaseCost, "TRY") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {materialNeeds.length > 1 && (
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50/60 dark:border-white/10 dark:bg-white/[0.02]">
                      <tr className="font-bold text-slate-800 dark:text-zinc-100">
                        <td className="px-3 py-2">TOPLAM</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-teal-700 dark:text-teal-400">
                          {fmtN(totalBars, 0)} boy
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtKg(totalPurchaseKg)} kg</td>
                        <td />
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtQuoteMoney(totalPurchaseCost, "TRY")}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="w-full space-y-3 md:w-96">
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-[var(--color-panel-border)]">
            <button
              type="button"
              onClick={() => setExpensesOpen((v) => !v)}
              className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
            >
              <Ship className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-zinc-300">
                İhracat & Nakliye Masrafları
              </span>
              <span className="ml-auto flex items-center gap-2">
                {hasExpenses && (
                  <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-sky-700 dark:bg-sky-500/10 dark:text-sky-400">
                    {fmtQuoteMoney(expenseSumTry, "TRY")}
                  </span>
                )}
                <span className="text-slate-400 dark:text-zinc-500">{expensesOpen ? "−" : "+"}</span>
              </span>
            </button>

            {expensesOpen && (
              <div className="space-y-2.5 border-t border-slate-200 px-3.5 py-3 dark:border-[var(--color-panel-border)]">
                <p className="text-[10px] leading-relaxed text-slate-400 dark:text-zinc-500">
                  Masraflar <strong>TL</strong> girilir
                  {currency !== "TRY" && " ve teklifin kuruyla çevrilir"}. Ara toplama eklenir,
                  birim fiyatlar değişmez. Buradaki tutar <strong>tahmindir</strong> — fiilen
                  ödenen masraf sevkiyat sırasında irsaliyeye girilir.
                </p>
                {EXPENSE_FIELDS.map((f) => (
                  <label key={f.key} className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{f.label}</span>
                    <span className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={expenses[f.key] || ""}
                        placeholder="0"
                        onFocus={(e) => e.target.select()}
                        onChange={(e) =>
                          onExpenseChange({ [f.key]: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className={`${ERP_FIELD} w-32 px-2 py-1.5 text-right text-xs tabular-nums`}
                      />
                      <span className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">TL</span>
                    </span>
                  </label>
                ))}
                {hasExpenses && fxMissing && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-medium text-rose-600 dark:border-rose-900/50 dark:bg-rose-500/10 dark:text-rose-400">
                    Kur okunamadı — TL masrafın {currency} karşılığı hesaplanamıyor. Kaydetmek için
                    kurun yüklenmesini bekleyin.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl erp-card p-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium">
                <span>Ara Toplam (Net):</span>
                <span className="tabular-nums">{fmtQuoteMoney(grandTotalExclTax, currency)}</span>
              </div>

              {hasExpenses && (
                <>
                  {EXPENSE_FIELDS.filter((f) => expenses[f.key] > 0).map((f) => (
                    <div key={f.key} className="flex justify-between text-xs text-sky-700 dark:text-sky-400">
                      <span>{f.label}:</span>
                      <span className="tabular-nums">
                        {fmtQuoteMoney(
                          currency !== "TRY" && exchangeRate && exchangeRate > 0
                            ? expenses[f.key] / exchangeRate
                            : expenses[f.key],
                          currency,
                        )}
                        {currency !== "TRY" && (
                          <span className="ml-1 text-slate-400 dark:text-zinc-500">
                            ({fmtQuoteMoney(expenses[f.key], "TRY")})
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-dashed border-slate-200 pt-1.5 font-semibold text-slate-600 dark:border-neutral-800 dark:text-slate-300">
                    <span>Masraflı Ara Toplam:</span>
                    <span className="tabular-nums">
                      {fmtQuoteMoney(grandTotalExclTax + expensesExclTax, currency)}
                    </span>
                  </div>
                </>
              )}

              <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium">
                <span>KDV Tutarı (%{taxRate}):</span>
                <span className="tabular-nums">{fmtQuoteMoney(taxAmount, currency)}</span>
              </div>
              <div className="border-t border-slate-200 dark:border-neutral-800 my-1 pt-2 flex justify-between font-extrabold text-slate-900 dark:text-[var(--color-heading)] text-lg">
                <span>Genel Toplam:</span>
                <span className="tabular-nums text-sky-600 dark:text-sky-400">{fmtQuoteMoney(grandTotalInclTax, currency)}</span>
              </div>

              {currency !== "TRY" && exchangeRate && (
                <div className="mt-2 pt-2 border-t border-dashed border-slate-200 dark:border-neutral-800 text-xs text-slate-500 space-y-1">
                  <div className="flex justify-between">
                    <span>≈ Ara Toplam (TL):</span>
                    <span className="tabular-nums">{fmtQuoteMoney(grandTotalExclTaxTry, "TRY")}</span>
                  </div>
                  {hasExpenses && (
                    <div className="flex justify-between text-sky-700 dark:text-sky-400">
                      <span>+ Masraflar (TL):</span>
                      <span className="tabular-nums">{fmtQuoteMoney(expenseSumTry, "TRY")}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>≈ KDV Tutarı (TL):</span>
                    <span className="tabular-nums">{fmtQuoteMoney(taxAmountTry, "TRY")}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                    <span>≈ Genel Toplam (TL):</span>
                    <span className="tabular-nums">{fmtQuoteMoney(grandTotalInclTaxTry, "TRY")}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
