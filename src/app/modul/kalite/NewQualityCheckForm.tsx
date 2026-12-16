"use client";

import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { Plus, X, Search, AlertTriangle } from "lucide-react";
import { QC_RESULT, DEFECT_TYPE } from "@/lib/constants";
import { createQualityCheck } from "./actions";
import { ERP_FIELD } from "@/lib/ui-classes";
import { clampNumberInput } from "@/lib/auto-format";
import { useToast } from "@/components/ToastProvider";

type OrderOption = {
  id: string;
  label: string;
  revisionSummary?: string | null;
  revisionDate?: string | null;
  items?: {
    id: string;
    description: string;
    quantity: number;
    qcApprovedQty: number;
    producedQty?: number;
    scrapQty?: number;
  }[];
};

export default function NewQualityCheckForm({ 
  orders, 
  defaultOrderId = "", 
  defaultOrderItemId = "",
  label = "Kalite Kontrol Kaydı",
  variant = "secondary",
  employees
}: { 
  orders: OrderOption[];
  defaultOrderId?: string;
  defaultOrderItemId?: string;
  label?: string;
  variant?: "primary" | "secondary";
  employees?: { id: string; fullName: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [orderId, setOrderId] = useState(defaultOrderId);
  const [orderItemId, setOrderItemId] = useState(defaultOrderItemId);
  const [result, setResult] = useState("GECTI");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  const [inspectorSearch, setInspectorSearch] = useState("");
  const [selectedInspectors, setSelectedInspectors] = useState<string[]>([]);

  const selectedOrder = orders.find(o => o.id === orderId);
  const selectedItem = selectedOrder?.items?.find((it) => it.id === orderItemId);
  const reddedildi = result === "RED" || result === "REVIZE";
  const remainingByOrder = selectedItem
    ? Math.max(0, selectedItem.quantity - selectedItem.qcApprovedQty)
    : null;
  const producedQty = selectedItem?.producedQty ?? 0;
  const remainingByProduction =
    producedQty > 0 ? Math.max(0, producedQty - (selectedItem?.qcApprovedQty ?? 0)) : null;
  const maxApproveQty =
    remainingByOrder === null
      ? null
      : remainingByProduction === null
        ? remainingByOrder
        : Math.min(remainingByOrder, remainingByProduction);
  const productionShortfall =
    remainingByOrder !== null && remainingByProduction !== null
      ? remainingByOrder - remainingByProduction
      : 0;

  const inputCls = `${ERP_FIELD} [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200`;

  const trValidity = {
    onInvalid: (e: React.SyntheticEvent<HTMLElement>) =>
      (e.currentTarget as HTMLInputElement).setCustomValidity("Lütfen bu alanı doldurun."),
    onInput: (e: React.SyntheticEvent<HTMLElement>) =>
      (e.currentTarget as HTMLInputElement).setCustomValidity(""),
  };

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (selectedInspectors.length === 0) {
      setError("Lütfen en az bir kontrolör seçiniz.");
      return;
    }
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createQualityCheck(formData);
      if (res?.ok) {
        setOpen(false);
        setOrderId("");
        setOrderItemId("");
        setResult("GECTI");
        setSelectedInspectors([]);
        setInspectorSearch("");
        if (res.warning) showToast(res.warning, "warning", 15_000);
      }
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={variant === "primary" ? "inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 shadow-sm" : "inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"}>
        <Plus className="h-4 w-4" />
        {label}
      </button>

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl erp-card p-5 custom-scrollbar">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 dark:text-zinc-100">Yeni Kalite Kontrol Kaydı</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Sipariş
                  <select name="orderId" value={orderId} onChange={(e) => setOrderId(e.target.value)} className={`mt-1.5 ${inputCls}`} required {...trValidity}>
                    <option value="">— seçilmedi —</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                  </select>
                </label>
                
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Sipariş Kalemi
                  <select name="orderItemId" value={orderItemId} onChange={(e) => setOrderItemId(e.target.value)} className={`mt-1.5 ${inputCls}`} disabled={!selectedOrder || !selectedOrder.items || selectedOrder.items.length === 0} required {...trValidity}>
                    <option value="">— Seçilmedi —</option>
                    {selectedOrder?.items?.map((it) => {
                      const kalan = Math.max(0, it.quantity - it.qcApprovedQty);
                      return (
                        <option key={it.id} value={it.id}>
                          {it.description} — kalan {kalan.toLocaleString("tr-TR")} / toplam {it.quantity.toLocaleString("tr-TR")}
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>

              {selectedOrder?.revisionSummary && (
                <div className="flex items-start gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs dark:border-orange-500/30 dark:bg-orange-500/10">
                  <span className="mt-0.5 text-orange-600">⚠</span>
                  <p className="text-orange-800 dark:text-orange-300">
                    <b>Sipariş revize edildi — {selectedOrder.revisionSummary}.</b>{" "}
                    Daha önce onaylanan miktar tekrar kontrol edilmez; yalnızca <b>kalan/ek miktar</b> için kayıt girin.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Sonuç
                  <select name="result" value={result} onChange={(e) => setResult(e.target.value)} className={`mt-1.5 ${inputCls}`}>
                    {QC_RESULT.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </label>
                <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 flex flex-col h-[180px]">
                  Kontrolör(ler)
                  <div className="mt-1.5 flex flex-col rounded-lg erp-inset flex-1 overflow-hidden">
                    <div className="relative border-b border-slate-100 dark:border-white/5 shrink-0">
                      <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input 
                        type="text" 
                        placeholder="Personel ara..." 
                        value={inspectorSearch}
                        onChange={(e) => setInspectorSearch(e.target.value)}
                        className="w-full bg-transparent py-2 pl-8 pr-3 text-[13px] text-slate-700 outline-none dark:text-zinc-200"
                      />
                    </div>
                    <div className="flex-1 overflow-y-auto p-1.5 custom-scrollbar bg-slate-50/50 dark:bg-black/20">
                      {employees
                        ?.filter(e => e.fullName.toLowerCase().includes(inspectorSearch.toLowerCase()))
                        .map(e => (
                          <label key={e.id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 transition hover:bg-slate-100 dark:hover:bg-white/10">
                            <input 
                              type="checkbox" 
                              name="inspector"
                              value={e.fullName}
                              checked={selectedInspectors.includes(e.fullName)}
                              onChange={(ev) => {
                                if (ev.target.checked) setSelectedInspectors(p => [...p, e.fullName]);
                                else setSelectedInspectors(p => p.filter(x => x !== e.fullName));
                              }}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600/20 dark:border-white/20 dark:bg-zinc-900"
                            />
                            <span className="text-[13px] font-medium text-slate-700 dark:text-zinc-300">{e.fullName}</span>
                          </label>
                      ))}
                      {employees?.filter(e => e.fullName.toLowerCase().includes(inspectorSearch.toLowerCase())).length === 0 && (
                        <div className="p-3 text-center text-xs text-slate-400">Sonuç bulunamadı</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {result === "GECTI" && orderItemId && maxApproveQty !== null && maxApproveQty > 0 && (
                <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Onaylanan Miktar
                  <input
                    name="approvedQty"
                    type="number"
                    min={1}
                    max={maxApproveQty}
                    step="any"
                    defaultValue={maxApproveQty}
                    className={`mt-1.5 ${inputCls}`}
                  />
                  <span className="mt-1 block text-[11px] text-slate-400">
                    Sipariş: {selectedItem?.quantity} · Önceki QC onayı: {selectedItem?.qcApprovedQty}
                    {producedQty > 0 && (
                      <>
                        {" · "}
                        <strong className="font-semibold text-slate-500 dark:text-zinc-300">
                          Üretilen: {producedQty.toLocaleString("tr-TR")}
                        </strong>
                        {selectedItem?.scrapQty ? ` (${selectedItem.scrapQty.toLocaleString("tr-TR")} fire)` : ""}
                      </>
                    )}
                    {" · "}Kalan: {maxApproveQty}
                  </span>
                  {productionShortfall > 0 && (
                    <span className="mt-1.5 flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] font-medium leading-snug text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
                      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                      <span>
                        Üretim siparişi karşılamıyor: tezgahtan{" "}
                        <strong className="font-semibold">{producedQty.toLocaleString("tr-TR")}</strong> adet çıktı,
                        sipariş <strong className="font-semibold">{selectedItem?.quantity.toLocaleString("tr-TR")}</strong>{" "}
                        adet. Onay en fazla {maxApproveQty} adet olabilir —{" "}
                        {productionShortfall.toLocaleString("tr-TR")} adet için ek üretim gerekir.
                      </span>
                    </span>
                  )}
                </label>
              )}

              {reddedildi && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/30 dark:bg-rose-900/10">
                  <label className="text-xs font-medium text-rose-800 dark:text-rose-400">
                    Hata Tipi
                    <select name="defectType" defaultValue="OLCU" className={`mt-1.5 ${inputCls}`}>
                      {DEFECT_TYPE.map((d) => (
                        <option key={d.value} value={d.value}>{d.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-medium text-rose-800 dark:text-rose-400">
                    Fire Adedi
                    <input name="scrapCount" type="number" min="0" max={1000000} defaultValue="0" onChange={(e) => clampNumberInput(e, 1000000)} className={`mt-1.5 ${inputCls}`} />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Ölçüm (Opsiyonel)
                  <input name="measurement" placeholder="örn. Ø12.02 (tol. ±0.05)" maxLength={300} className={`mt-1.5 ${inputCls}`} />
                </label>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Tarih
                  <input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className={`mt-1.5 ${inputCls}`} required {...trValidity} />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
                Not (Opsiyonel)
                <input name="note" placeholder="Eklemek istediğiniz notlar..." maxLength={500} className={`mt-1.5 ${inputCls}`} />
              </label>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">{error}</p>
              )}
              
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-white/10 mt-6">
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/10">Vazgeç</button>
                <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
                  {pending ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
