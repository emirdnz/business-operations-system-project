"use client";

import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Plus, X, Trash2, AlertTriangle, Layers, Calculator } from "lucide-react";
import { FormHint } from "@/components/FormHint";
import { createMultipleBoms } from "./actions";
import Link from "next/link";
import { ERP_FIELD, ERP_FIELD_SM, ERP_BTN_SECONDARY } from "@/lib/ui-classes";
import NumInput from "@/components/NumInput";
import { barPlan, barPlanSteps } from "@/lib/cost-settings-shared";

type MaterialOption = {
  id: string;
  name: string;
  unit: string;
  currentStock?: number | null;
  barLengthMm?: number | null;
};
type OrderOption = {
  id: string;
  orderNo: string;
  items: {
    id: string;
    description: string;
    quantity: number;
    materialType?: string | null;
    productCode?: string | null;
    partLength?: number;
    cuttingAllowanceMm?: number | null;
  }[];
};

type Row = { materialId: string; quantityPer: number };

type BomFormState = {
  id: string;
  productName: string;
  outputQty: number;
  description: string;
  materialType?: string | null;
  productCode?: string | null;
  partLength?: number;
  cuttingAllowanceMm?: number | null;
  rows: Row[];
};

const emptyBom = (): BomFormState => ({
  id: crypto.randomUUID(),
  productName: "",
  outputQty: 1,
  description: "",
  rows: [{ materialId: "", quantityPer: 1 }],
});

export default function NewBomForm({
  materials,
  orders = [],
  initialOrderId,
  initialOpen,
  defaultCuttingAllowanceMm = 3,
  defaultBarLengthMm = 3000,
  defaultChuckWasteMm = 100,
}: {
  materials: MaterialOption[];
  orders?: OrderOption[];
  initialOrderId?: string;
  initialOpen?: boolean;
  defaultCuttingAllowanceMm?: number;
  defaultBarLengthMm?: number;
  defaultChuckWasteMm?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen || false);
  const [mounted, setMounted] = useState(false);
  const [boms, setBoms] = useState<BomFormState[]>([emptyBom()]);
  const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId || "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setMounted(true);
    if (initialOrderId && orders.length > 0) {
      const order = orders.find((o) => o.id === initialOrderId);
      if (order && order.items.length > 0) {
        setBoms(
          order.items.map((it) => ({
            id: crypto.randomUUID(),
            productName: `${it.productCode ? `${it.productCode} — ` : ""}${it.description}`,
            outputQty: it.quantity,
            description: `${order.orderNo} sipariş kalemi`,
            materialType: it.materialType,
            productCode: it.productCode,
            partLength: it.partLength,
            cuttingAllowanceMm: it.cuttingAllowanceMm,
            rows: [{ materialId: "", quantityPer: 1 }],
          })),
        );
      }
    }
  }, [initialOrderId, orders]);

  const [showCalc, setShowCalc] = useState<{ bomIndex: number; rowIndex: number } | null>(null);
  const [calcState, setCalcState] = useState({
    barLength: defaultBarLengthMm,
    chuckWaste: defaultChuckWasteMm,
    partLength: 0,
    cuttingWidth: defaultCuttingAllowanceMm,
  });

  function updateBom(bomIndex: number, patch: Partial<BomFormState>) {
    setBoms((prev) => prev.map((b, i) => (i === bomIndex ? { ...b, ...patch } : b)));
  }

  function updateRow(bomIndex: number, rowIndex: number, patch: Partial<Row>) {
    setBoms((prev) =>
      prev.map((b, i) => {
        if (i !== bomIndex) return b;
        return {
          ...b,
          rows: b.rows.map((r, rIdx) => (rIdx === rowIndex ? { ...r, ...patch } : r)),
        };
      }),
    );
  }

  function addRow(bomIndex: number) {
    setBoms((prev) =>
      prev.map((b, i) =>
        i === bomIndex ? { ...b, rows: [...b.rows, { materialId: "", quantityPer: 1 }] } : b,
      ),
    );
  }

  function removeRow(bomIndex: number, rowIndex: number) {
    setBoms((prev) =>
      prev.map((b, i) =>
        i === bomIndex ? { ...b, rows: b.rows.filter((_, rIdx) => rIdx !== rowIndex) } : b,
      ),
    );
  }

  function handleOrderSelect(orderId: string) {
    setSelectedOrderId(orderId);
    setShowCalc(null);
    if (!orderId) {
      setBoms([emptyBom()]);
      return;
    }

    const order = orders.find((o) => o.id === orderId);
    if (order && order.items.length > 0) {
      setBoms(
        order.items.map((it) => ({
          id: crypto.randomUUID(),
          productName: `${it.productCode ? `${it.productCode} — ` : ""}${it.description}`,
          outputQty: it.quantity,
          description: `${order.orderNo} sipariş kalemi`,
          materialType: it.materialType,
          productCode: it.productCode,
          partLength: it.partLength,
          cuttingAllowanceMm: it.cuttingAllowanceMm,
          rows: [{ materialId: "", quantityPer: 1 }],
        })),
      );
    } else {
      setBoms([emptyBom()]);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (boms.some((b) => !b.productName.trim())) {
      setError("Lütfen tüm reçeteler için ürün adını giriniz.");
      return;
    }

    const hasEmptyBoms = boms.some(b => {
      const validComponents = b.rows.filter(r => r.materialId && r.quantityPer > 0);
      return validComponents.length === 0;
    });

    if (hasEmptyBoms) {
      setError("Lütfen tüm reçeteler için en az 1 hammadde seçiniz. Boş reçete oluşturamazsınız, eğer üretmeyecekseniz reçeteyi listeden silin.");
      return;
    }

    startTransition(async () => {
      const payloads = boms.map((b) => ({
        productName: b.productName,
        outputQty: b.outputQty,
        description: b.description,
        orderId: selectedOrderId || undefined,
        components: b.rows,
      }));

      const res = await createMultipleBoms(payloads);
      if (res?.ok) {
        setOpen(false);
        setBoms([emptyBom()]);
        setSelectedOrderId("");
        setShowCalc(null);
        router.refresh();
      } else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  function calcPreview(outputQty: number) {
    const totalPart = calcState.partLength + calcState.cuttingWidth;
    if (totalPart <= 0) return null;
    const bp = barPlan(totalPart, outputQty, calcState.barLength, calcState.chuckWaste, 0);
    if (bp.piecesPerBar <= 0) return { error: "Parça boyu çok büyük." as const };
    return { roundedBars: bp.bars, steps: barPlanSteps(bp) };
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="erp-btn-primary">
        <Plus className="h-4 w-4" />
        Yeni Reçete (BOM)
      </button>
    );
  }

  const inputCls = `${ERP_FIELD} [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200`;
  const numCls = `${ERP_FIELD_SM} [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200`;
  const unitOf = (id: string) => materials.find((m) => m.id === id)?.unit ?? "adet";

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div
        className="relative flex w-full max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-50">Yeni Ürün Reçetesi</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Ürün başına hammadde bileşenlerini tanımla · BOM
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {materials.length === 0 && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-950/40">
              <div className="flex gap-3">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-200">Sistemde hammadde yok</p>
                  <p className="mt-1 text-xs text-amber-800/80 dark:text-amber-300/80">
                    Reçete için en az bir hammadde / sarf / yarı mamul stoğu gerekli.
                  </p>
                  <Link
                    href="/modul/stok"
                    className="mt-3 inline-flex rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                  >
                    Stok Modülüne Git
                  </Link>
                </div>
              </div>
            </div>
          )}

          <form id="new-bom-form" onSubmit={handleSubmit} className="space-y-5">
            {orders.length > 0 && (
              <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Siparişten aktar
                  <select
                    value={selectedOrderId}
                    onChange={(e) => handleOrderSelect(e.target.value)}
                    className={`mt-1.5 ${inputCls}`}
                  >
                    <option value="">— Serbest reçete oluştur —</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNo} · {o.items.length} kalem
                      </option>
                    ))}
                  </select>
                </label>
                {selectedOrderId && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Layers className="h-3.5 w-3.5" />
                    Sipariş kalemleri için {boms.length} reçete formu hazırlandı.
                  </p>
                )}
              </section>
            )}

            <FormHint tone="info">
              <strong className="font-semibold">Toplam üretilecek miktar</strong> sipariş adediniz olsun. Alt satırda
              o miktar için hammadde seçin; çubuk boyu hesabı için <strong>Hesapla</strong> butonunu kullanın.
            </FormHint>

            <div className="space-y-4">
              {boms.map((bom, bomIndex) => (
                <article
                  key={bom.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/40"
                >
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/80">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-[11px] font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                        {bomIndex + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">
                          {bom.productName || `Reçete ${bomIndex + 1}`}
                        </p>
                        {bom.productCode && (
                          <p className="font-mono text-[10px] text-slate-400">{bom.productCode}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {bom.materialType && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                          {bom.materialType}
                        </span>
                      )}
                      {boms.length > 1 && (
                        <button
                          type="button"
                          title="Bu reçeteyi listeden çıkar"
                          onClick={() => setBoms((prev) => prev.filter((_, i) => i !== bomIndex))}
                          className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </header>

                  <div className="space-y-4 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <label className="sm:col-span-8 text-xs font-medium text-slate-500 dark:text-zinc-400">
                        Ürün adı *
                        <input
                          value={bom.productName}
                          onChange={(e) => updateBom(bomIndex, { productName: e.target.value })}
                          required
                          placeholder="örn. stok kodu — Nipel kapağı"
                          className={`mt-1.5 ${inputCls}`}
                        />
                      </label>
                      <label className="sm:col-span-4 text-xs font-medium text-slate-500 dark:text-zinc-400">
                        Üretilecek miktar
                        <input
                          value={bom.outputQty}
                          onChange={(e) => updateBom(bomIndex, { outputQty: Number(e.target.value) })}
                          type="number"
                          min={1}
                          className={`mt-1.5 ${inputCls}`}
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
                      Açıklama
                      <input
                        value={bom.description}
                        onChange={(e) => updateBom(bomIndex, { description: e.target.value })}
                        placeholder="Opsiyonel not"
                        className={`mt-1.5 ${inputCls}`}
                      />
                    </label>

                    <div className="rounded-xl border border-slate-200 dark:border-zinc-800">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-zinc-800">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                          Gerekli hammaddeler
                        </p>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {bom.outputQty || 1} adet ürün için
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                        {bom.rows.map((r, i) => {
                          const isCalcOpen = showCalc?.bomIndex === bomIndex && showCalc?.rowIndex === i;
                          const needsCalcHint = Boolean(r.materialId) && r.quantityPer === 1 && !isCalcOpen;

                          return (
                            <div key={i} className="space-y-3 p-3">
                              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto_auto]">
                                <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                  Malzeme
                                  <select
                                    value={r.materialId}
                                    onChange={(e) => updateRow(bomIndex, i, { materialId: e.target.value })}
                                    className={`mt-1 ${numCls} w-full`}
                                  >
                                    <option value="">— malzeme seç —</option>
                                    {materials.map((m) => {
                                      const taken = bom.rows.some(
                                        (other, oi) => oi !== i && other.materialId === m.id,
                                      );
                                      if (taken && r.materialId !== m.id) return null;
                                      return (
                                        <option key={m.id} value={m.id}>
                                          {m.name}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </label>

                                <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                  Miktar ({unitOf(r.materialId)})
                                  <NumInput placeholder="0"
                                    type="number"
                                    min={0.01}
                                    step="any"
                                    value={r.quantityPer}
                                    onChange={(e) =>
                                      updateRow(bomIndex, i, { quantityPer: Number(e.target.value) })
                                    }
                                    className={`mt-1 ${numCls} w-full`}
                                  />
                                </label>

                                <button
                                  type="button"
                                  title="Çubuk boyundan miktar hesapla"
                                  onClick={() => {
                                    if (!isCalcOpen) {
                                      setShowCalc({ bomIndex, rowIndex: i });
                                      const rowMaterial = materials.find((m) => m.id === r.materialId);
                                      setCalcState((s) => ({
                                        ...s,
                                        barLength:
                                          rowMaterial?.barLengthMm && rowMaterial.barLengthMm > 0
                                            ? rowMaterial.barLengthMm
                                            : defaultBarLengthMm,
                                        partLength: bom.partLength || s.partLength,
                                        cuttingWidth:
                                          bom.cuttingAllowanceMm ?? defaultCuttingAllowanceMm,
                                      }));
                                    } else setShowCalc(null);
                                  }}
                                  className={`inline-flex h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                                    isCalcOpen
                                      ? "bg-sky-600 text-white"
                                      : needsCalcHint
                                        ? "bg-sky-100 text-sky-700 ring-1 ring-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-500/40"
                                        : "bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-sky-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-sky-500/15 dark:hover:text-sky-300"
                                  }`}
                                >
                                  <Calculator className="h-3.5 w-3.5" />
                                  Hesapla
                                </button>

                                {bom.rows.length > 1 ? (
                                  <button
                                    type="button"
                                    onClick={() => removeRow(bomIndex, i)}
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                ) : (
                                  <span className="hidden sm:block sm:w-[38px]" />
                                )}
                              </div>

                              {isCalcOpen && (
                                <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-3 dark:border-sky-500/25 dark:bg-sky-500/10">
                                  <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                                    Çubuk boyu hesaplayıcı
                                  </p>
                                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                    {(
                                      [
                                        ["barLength", "Çubuk boyu (mm)"],
                                        ["chuckWaste", "Fener payı (mm)"],
                                        ["partLength", "Parça boyu (mm)"],
                                        ["cuttingWidth", "Kesme boyu (mm)"],
                                      ] as const
                                    ).map(([key, label]) => (
                                      <label key={key} className="text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                                        {label}
                                        <NumInput placeholder="0"
                                          type="number"
                                          value={calcState[key]}
                                          onChange={(e) =>
                                            setCalcState((s) => ({
                                              ...s,
                                              [key]: Number(e.target.value),
                                            }))
                                          }
                                          className={`${numCls} mt-1 w-full`}
                                        />
                                      </label>
                                    ))}
                                  </div>

                                  <div className="mt-3 flex flex-col gap-3 border-t border-sky-200/70 pt-3 sm:flex-row sm:items-end sm:justify-between dark:border-sky-500/20">
                                    <div className="text-xs leading-relaxed text-sky-900/85 dark:text-sky-100/80">
                                      {(() => {
                                        const preview = calcPreview(bom.outputQty);
                                        if (!preview) return <span>Parça boyunu girin…</span>;
                                        if ("error" in preview) return <span>{preview.error}</span>;
                                        return (
                                          <>
                                            <p>{preview.steps.pieceStep}</p>
                                            <p>{preview.steps.barStep}</p>
                                            <p className="text-amber-700 dark:text-amber-300">
                                              Alınacak: <b>{preview.roundedBars} boy</b>
                                            </p>
                                          </>
                                        );
                                      })()}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const preview = calcPreview(bom.outputQty);
                                        if (!preview || "error" in preview) return;
                                        updateRow(bomIndex, i, { quantityPer: preview.roundedBars });
                                        setShowCalc(null);
                                      }}
                                      className="shrink-0 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
                                    >
                                      Miktara aktar
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="border-t border-slate-100 px-3 py-2.5 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => addRow(bomIndex)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Bileşen ekle
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            )}
          </form>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <button type="button" onClick={() => setOpen(false)} className={ERP_BTN_SECONDARY}>
            Vazgeç
          </button>
          <button
            type="submit"
            form="new-bom-form"
            disabled={pending || materials.length === 0}
            className="erp-btn-primary disabled:opacity-60"
          >
            {pending
              ? "Kaydediliyor…"
              : boms.length > 1
                ? `Tümünü kaydet (${boms.length})`
                : "Reçete oluştur"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
