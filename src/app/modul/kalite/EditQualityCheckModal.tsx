"use client";

import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Edit2 } from "lucide-react";
import { QC_RESULT, DEFECT_TYPE } from "@/lib/constants";
import { updateQualityCheck } from "./actions";
import MoneyInput from "@/components/MoneyInput";
import { ERP_FIELD } from "@/lib/ui-classes";

export default function EditQualityCheckModal({ check, isMenuItem }: { check: any, isMenuItem?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [result, setResult] = useState(check.result || "GECTI");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reddedildi = result === "RED" || result === "REVIZE";

  const inputCls = `${ERP_FIELD} [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200`;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateQualityCheck(check.id, formData);
      if (res?.ok) {
        setOpen(false);
      }
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      {isMenuItem ? (
        <button 
          type="button" 
          onClick={() => setOpen(true)} 
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Edit2 className="h-4 w-4 text-violet-500" />
          <span>Düzenle</span>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="text-slate-400 transition hover:text-sky-600 dark:hover:text-sky-400" title="Düzenle">
          <Edit2 className="h-4 w-4" />
        </button>
      )}

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl erp-card p-5 custom-scrollbar">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 dark:text-zinc-100">Kalite Kontrol Düzenle</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Sonuç
                  <select name="result" value={result} onChange={(e) => setResult(e.target.value)} disabled className={`mt-1.5 opacity-60 ${inputCls}`}>
                    {QC_RESULT.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-[10px] text-slate-400">Sonuç veya miktar hatalıysa, bu kaydı silip yeniden girin.</p>
                </label>
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Kontrolör
                  <input name="inspector" defaultValue={check.inspector || ""} placeholder="Kontrolörü girin" className={`mt-1.5 ${inputCls}`} />
                </label>
              </div>

              {reddedildi && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/30 dark:bg-rose-900/10">
                  <label className="text-xs font-medium text-rose-800 dark:text-rose-400">
                    Hata Tipi
                    <select name="defectType" defaultValue={check.defectType || "OLCU"} className={`mt-1.5 ${inputCls}`}>
                      {DEFECT_TYPE.map((d) => (
                        <option key={d.value} value={d.value}>{d.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-medium text-rose-800 dark:text-rose-400">
                    Fire Adedi
                    <MoneyInput name="scrapCount" defaultValue={check.scrapCount || 0} maxVal={1000000} placeholder="0" className={`mt-1.5 ${inputCls}`} />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Ölçüm (Opsiyonel)
                  <input name="measurement" defaultValue={check.measurement || ""} placeholder="örn. Ø12.02 (tol. ±0.05)" className={`mt-1.5 ${inputCls}`} />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
                Not (Opsiyonel)
                <input name="note" defaultValue={check.note || ""} placeholder="Eklemek istediğiniz notlar..." className={`mt-1.5 ${inputCls}`} />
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
