"use client";

import { useState } from "react";
import { Calculator, Link2 } from "lucide-react";
import PurchaseRequestButton from "./PurchaseRequestButton";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import { barPlan, barPlanSteps } from "@/lib/cost-settings-shared";

export type BomData = {
  id: string;
  code: string;
  productName: string;
  outputQty: number;
  orderNo?: string | null;
  qtyBelirsiz?: boolean;
  orderQty?: number | null;
  revisionSummary?: string | null;
  components: {
    materialId: string;
    materialName: string;
    unit: string;
    quantityPer: number;
    currentStock: number;
    barLengthMm: number;
  }[];
};

function defaultTarget(bom: BomData | undefined): number {
  if (!bom) return 0;
  if (bom.orderQty && bom.orderQty > 0) return bom.orderQty;
  return bom.outputQty > 0 ? bom.outputQty : 1;
}

export default function MrpCalculator({
  boms,
  barSafetyMarginMm = 100,
}: {
  boms: BomData[];
  barSafetyMarginMm?: number;
}) {
  const [bomId, setBomId] = useState(boms[0]?.id ?? "");
  const [target, setTarget] = useState<number>(() => defaultTarget(boms[0]));

  const bom = boms.find((b) => b.id === bomId);
  const factor = bom && bom.outputQty > 0 ? target / bom.outputQty : 0;

  function selectBom(id: string) {
    setBomId(id);
    setTarget(defaultTarget(boms.find((b) => b.id === id)));
  }

  const inputCls =
    "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200";

  return (
    <div className="erp-card rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-2">
        <Calculator className="h-5 w-5 text-sky-600" />
        <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">Malzeme İhtiyaç Hesabı (MRP)</h2>
      </div>

      {boms.length === 0 ? (
        <p className="text-sm text-slate-400 dark:text-zinc-500">Önce bir ürün reçetesi (BOM) oluşturun.</p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Ürün Reçetesi
              <select value={bomId} onChange={(e) => selectBom(e.target.value)} className={`mt-1 block ${inputCls}`}>
                {boms.map((b) => (<option key={b.id} value={b.id}>{b.code} — {b.productName}</option>))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Üretilecek Adet
              <FormattedNumberInput placeholder="0" value={target} onChange={(n: number) => setTarget(n)} maxVal={1000000} className={`mt-1 block w-32 ${inputCls}`} />
            </label>
            {bom?.orderNo && (
              <div className="flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700 dark:bg-sky-500/10 dark:text-sky-400">
                <Link2 className="h-3.5 w-3.5" />
                {bom.qtyBelirsiz ? (
                  <>
                    {bom.orderNo} · <b className="text-amber-600 dark:text-amber-400">adet siparişten okunamadı</b>
                    {" — "}sipariş birden çok farklı kalem içeriyor ve reçete adı hiçbiriyle
                    kesin eşleşmiyor. Üretilecek adedi elle girin.
                  </>
                ) : (
                  <>
                    {bom.orderNo} · siparişteki güncel miktar:{" "}
                    <b>{(bom.orderQty ?? 0).toLocaleString("tr-TR")} adet</b>
                  </>
                )}
                {bom.orderQty != null && bom.orderQty > 0 && target !== bom.orderQty && (
                  <button
                    type="button"
                    onClick={() => setTarget(bom.orderQty!)}
                    className="ml-1 rounded bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white transition hover:bg-sky-700"
                  >
                    Sipariş miktarını kullan
                  </button>
                )}
              </div>
            )}
          </div>

          {bom?.revisionSummary && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs dark:border-orange-500/30 dark:bg-orange-500/10">
              <span className="mt-0.5 text-orange-600">⚠</span>
              <p className="text-orange-800 dark:text-orange-300">
                <b>Sipariş revize edildi — {bom.revisionSummary}.</b>{" "}
                Hammadde ihtiyacı güncel miktara göre yeniden hesaplanmalıdır.
              </p>
            </div>
          )}

          {bom && (
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/[0.08]">
              <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.02] dark:text-zinc-400">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Malzeme</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Gereken</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Stokta</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Eksik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                  {bom.components.map((c, i) => {
                    const required = c.unit.toLowerCase() === 'adet' ? Math.ceil(c.quantityPer * factor) : Math.round(c.quantityPer * factor * 1000) / 1000;
                    const available = Math.max(0, c.currentStock);
                    const shortfall = Math.max(0, Math.round((required - available) * 1000) / 1000);
                    const barLen = c.barLengthMm > 0 ? c.barLengthMm : 1;
                    const pieceMm = bom && bom.outputQty > 0 ? c.quantityPer / bom.outputQty : c.quantityPer;
                    const bp = barPlan(pieceMm, target, barLen, barSafetyMarginMm, 0);
                    const bpSteps = barPlanSteps(bp);
                    const stockBars = Math.floor(available / barLen);
                    const missingBars = Math.max(0, bp.bars - stockBars);
                    return (
                      <tr key={i} className={shortfall > 0 ? "bg-rose-50/40 dark:bg-rose-950/20" : ""}>
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-700 dark:text-zinc-200">{c.materialName}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-slate-700 dark:text-zinc-200">
                          <div>{required} {c.unit}</div>
                          {c.unit.toLowerCase() === "mm" && (
                            <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
                              {bp.bars > 0 ? (
                                <>
                                  <div>{bpSteps.pieceStep} ({barLen} − {barSafetyMarginMm} mm fener payı)</div>
                                  <div>{bpSteps.barStep}</div>
                                </>
                              ) : pieceMm > 0 ? (
                                `Parça (${Math.round(pieceMm * 10) / 10} mm) çubuktan uzun`
                              ) : (
                                "—"
                              )}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-slate-500 dark:text-zinc-400">
                          <div>{c.currentStock} {c.unit}</div>
                          {c.unit.toLowerCase() === "mm" && (
                            <div className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              ({stockBars} Boy)
                            </div>
                          )}
                        </td>
                        <td className={`px-3 py-2 text-right font-semibold ${shortfall > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                          {shortfall > 0 ? (
                            <div className="flex flex-col items-end gap-1">
                              <div className="flex items-center gap-2">
                                <span>{shortfall} {c.unit}</span>
                                <PurchaseRequestButton materialId={c.materialId} shortfall={shortfall} />
                              </div>
                              {c.unit.toLowerCase() === "mm" && bp.bars > 0 && (
                                <div className="text-[10px] text-rose-500 dark:text-rose-400">
                                  Eksik: {bp.bars} boy gerekli − {stockBars} boy stokta = {missingBars} boy
                                </div>
                              )}
                            </div>
                          ) : "Yeterli"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
