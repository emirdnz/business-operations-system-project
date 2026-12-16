"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { Edit2, X } from "lucide-react";
import { updatePurchaseRequest } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";
import { CURRENCIES } from "@/lib/constants";

export default function EditRequestModal({
  request,
  materials,
  parties,
}: {
  request: any;
  materials: any[];
  parties: CariPartyOption[];
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [supplierId, setSupplierId] = useState(request.supplierId || "");
  const [customerId, setCustomerId] = useState(request.customerId || "");

  const [isCustom, setIsCustom] = useState(!request.materialId);

  useEffect(() => setMounted(true), []);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updatePurchaseRequest(request.id, formData);
      if (res?.ok) {
        setOpen(false);
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200";

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-600 dark:hover:bg-white/10 dark:hover:text-sky-400 transition"
        title="Düzenle"
      >
        <Edit2 className="h-4 w-4" />
      </button>

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white dark:bg-zinc-950 dark:border-white/10 p-6 shadow-sm dark:shadow-none custom-scrollbar">
            <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-white/10">
              <h2 className="text-xl font-bold text-slate-800 dark:text-zinc-100">Satın Alma Talebini Düzenle</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2 rounded-lg border border-sky-100 bg-sky-50 p-4 dark:border-sky-900/30 dark:bg-sky-900/10">
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-sm font-semibold text-sky-900 dark:text-sky-300">
                      Talep Edilen Malzeme *
                    </label>
                    <label className="flex items-center gap-2 text-xs text-sky-700 dark:text-sky-400 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={isCustom} 
                        onChange={(e) => setIsCustom(e.target.checked)} 
                        className="rounded border-sky-300 text-sky-600 focus:ring-zinc-500" 
                      />
                      Stok Dışı / Serbest Kalem
                    </label>
                  </div>
                  
                  {!isCustom ? (
                    <select name="materialId" defaultValue={request.materialId || ""} required className={inputCls}>
                      <option value="">Malzeme seçiniz...</option>
                      {materials.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.code})</option>
                      ))}
                    </select>
                  ) : (
                    <input 
                      name="itemName" 
                      defaultValue={request.itemName || ""}
                      required 
                      placeholder="Malzeme veya Ürün adını serbestçe yazın..." 
                      className={inputCls} 
                    />
                  )}
                </div>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Miktar *
                  <input name="qty" defaultValue={request.qty} type="number" step="any" min="0" required className={`mt-1.5 ${inputCls}`} />
                </label>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Öngörülen Tutar *
                  <div className="mt-1.5 flex gap-2">
                    <div className="min-w-0 flex-1">
                      <MoneyInput name="cost" defaultValue={Number(request.cost)} required className={inputCls} />
                    </div>
                    <div className="w-24 shrink-0">
                      <select name="currency" defaultValue={request.currency ?? "TRY"} aria-label="Para birimi" className={inputCls}>
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </label>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Talep Eden Departman *
                  <input name="department" defaultValue={request.department} required className={`mt-1.5 ${inputCls}`} />
                </label>

                <div className="grid grid-cols-2 gap-4">
                  <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    Öncelik
                    <select name="priority" defaultValue={request.priority} className={`mt-1.5 ${inputCls}`}>
                      <option value="Normal">Normal</option>
                      <option value="Acil">Acil</option>
                    </select>
                  </label>

                  <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    Durum
                    <select name="status" defaultValue={request.status} className={`mt-1.5 ${inputCls}`}>
                      <option value="Onay Bekliyor">Onay Bekliyor</option>
                      <option value="Onaylandı">Onaylandı</option>
                      <option value="Satın Alındı">Satın Alındı</option>
                      <option value="Reddedildi">Reddedildi</option>
                      <option value="İptal Edildi">İptal Edildi</option>
                    </select>
                  </label>

                  <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    İlişkili Tedarikçi (Opsiyonel)
                    <div className="mt-1.5">
                      <SearchableCariSelect
                        parties={parties}
                        filterPartyTypes={["TEDARIKCI"]}
                        value={supplierId}
                        onChange={(id) => setSupplierId(id)}
                        formBinding="supplierId"
                        allowEmpty
                        emptyLabel="Seçiniz..."
                        inputClassName={inputCls}
                      />
                    </div>
                  </label>

                  <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    İlişkili Müşteri (Opsiyonel)
                    <div className="mt-1.5">
                      <SearchableCariSelect
                        parties={parties}
                        filterPartyTypes={["MUSTERI"]}
                        value={customerId}
                        onChange={(id) => setCustomerId(id)}
                        formBinding="customerId"
                        allowEmpty
                        emptyLabel="Seçiniz..."
                        inputClassName={inputCls}
                      />
                    </div>
                  </label>
                </div>
                
                <div className="sm:col-span-2">
                  <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    Ek Notlar (Opsiyonel)
                    <textarea name="note" defaultValue={request.note || ""} rows={2} className={`mt-1.5 resize-none ${inputCls}`} />
                  </label>
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
                  {error}
                </p>
              )}
              
              <div className="mt-8 flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/10"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="erp-btn-primary px-6 py-2.5 disabled:opacity-60"
                >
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
