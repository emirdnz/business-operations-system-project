"use client";

import MoneyInput from "@/components/MoneyInput";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { Plus, ShoppingCart, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { createPurchaseRequest } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";
import { CURRENCIES } from "@/lib/constants";
import { useFormDraft } from "@/hooks/useFormDraft";
import { draftBody } from "@/lib/form-draft-kinds";
import { FormDraftBanner, FormDraftHint } from "@/components/FormDraftBanner";

export type PurchaseRequestPreset = {
  materialId?: string;
  supplierId?: string;
  priority?: "Normal" | "Acil";
  note?: string;
};

export default function NewRequestForm({
  materials,
  parties,
  preset,
  triggerLabel = "Yeni Talep Oluştur",
  triggerClassName = "erp-btn-primary",
}: {
  materials: any[];
  parties: CariPartyOption[];
  preset?: PurchaseRequestPreset;
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const router = useRouter();

  const EMPTY = {
    isCustom: false,
    materialId: preset?.materialId ?? "",
    itemName: "",
    qty: "",
    cost: 0,
    currency: "TRY",
    department: "",
    priority: preset?.priority ?? "Normal",
    supplierId: preset?.supplierId ?? "",
    customerId: "",
    note: preset?.note ?? "",
  };
  const [v, setV] = useState(EMPTY);
  const set = <K extends keyof typeof EMPTY>(k: K, val: (typeof EMPTY)[K]) => setV((p) => ({ ...p, [k]: val }));
  const [moneyKey, setMoneyKey] = useState(0);
  const resetForm = () => {
    setV(EMPTY);
    setMoneyKey((k) => k + 1);
    setError(null);
  };

  useEffect(() => setMounted(true), []);

  const draftOn = !preset;
  const draft = useFormDraft({
    kind: "satinAlma",
    enabled: draftOn,
    open,
    setOpen,
    body: draftBody(
      v.isCustom ? v.itemName : (materials.find((m) => m.id === v.materialId)?.name ?? ""),
      v,
      EMPTY,
    ),
    onRestore: (d) => {
      setV({ ...EMPTY, ...(d.values as Partial<typeof EMPTY>) });
      setMoneyKey((k) => k + 1);
    },
  });

  const closeForm = () => {
    if (draftOn) {
      draft.close();
      resetForm();
    }
    setOpen(false);
  };

  const discardDraft = async () => {
    if (await draft.discard()) {
      setOpen(false);
      resetForm();
    }
  };

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createPurchaseRequest(formData);
      if (res?.ok) {
        if (draftOn) {
          draft.clear();
          resetForm();
        }
        setOpen(false);
        showToast("Satın alma talebi oluşturuldu.", "success");
        router.refresh();
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (draftOn) {
            resetForm();
            draft.startNew();
          }
          setOpen(true);
        }}
        className={triggerClassName}
      >
        {preset ? <ShoppingCart className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {triggerLabel}
      </button>

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white dark:bg-zinc-950 dark:border-white/10 p-6 shadow-sm dark:shadow-none custom-scrollbar">
            <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-white/10">
              <h2 className="text-xl font-bold text-slate-800 dark:text-zinc-100">Yeni Satın Alma Talebi</h2>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <FormDraftBanner kind="satinAlma" info={draft.info} onDiscard={() => void discardDraft()} />
                <div className="sm:col-span-2 rounded-lg border border-sky-100 bg-sky-50 p-4 dark:border-sky-900/30 dark:bg-sky-900/10">
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-sm font-semibold text-sky-900 dark:text-sky-300">
                      Talep Edilen Malzeme *
                    </label>
                    <label className="flex items-center gap-2 text-xs text-sky-700 dark:text-sky-400 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={v.isCustom} 
                        onChange={(e) => set("isCustom", e.target.checked)} 
                        className="rounded border-sky-300 text-sky-600 focus:ring-zinc-500" 
                      />
                      Stok Dışı / Serbest Kalem
                    </label>
                  </div>
                  
                  {!v.isCustom ? (
                    <select name="materialId" required value={v.materialId} onChange={(e) => set("materialId", e.target.value)} className={inputCls}>
                      <option value="">Malzeme seçiniz...</option>
                      {materials.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.code})</option>
                      ))}
                    </select>
                  ) : (
                    <input 
                      name="itemName" 
                      value={v.itemName}
                      onChange={(e) => set("itemName", e.target.value)}
                      required 
                      placeholder="Malzeme veya Ürün adını serbestçe yazın..." 
                      className={inputCls} 
                    />
                  )}
                  <p className="mt-1.5 text-xs text-sky-600 dark:text-sky-400/80">
                    Sistemde kayıtlı olmayan bir ürün almak istiyorsanız "Stok Dışı" seçeneğini işaretleyin.
                  </p>
                </div>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Miktar *
                  <FormattedNumberInput required maxVal={1000000} placeholder="örn. 10" value={Number(v.qty) || 0} onChange={(n: number) => set("qty", n ? String(n) : "")} className={`mt-1.5 ${inputCls}`} />
            <input type="hidden" name="qty" value={v.qty} />
                </label>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Öngörülen Tutar *
                  <div className="mt-1.5 flex gap-2">
                    <div className="min-w-0 flex-1">
                      <MoneyInput key={moneyKey} name="cost" defaultValue={v.cost} onValueChange={(n) => set("cost", n)} required placeholder="örn. 14.500" className={inputCls} />
                    </div>
                    <div className="w-24 shrink-0">
                      <select name="currency" value={v.currency} onChange={(e) => set("currency", e.target.value)} aria-label="Para birimi" className={inputCls}>
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </label>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Talep Eden Departman *
                  <input name="department" required value={v.department} onChange={(e) => set("department", e.target.value)} placeholder="örn. CNC Torna Atölyesi" className={`mt-1.5 ${inputCls}`} />
                </label>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Öncelik Durumu
                  <select name="priority" value={v.priority} onChange={(e) => set("priority", e.target.value as "Normal" | "Acil")} className={`mt-1.5 ${inputCls}`}>
                    <option value="Normal">Normal</option>
                    <option value="Acil">Acil</option>
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  İlişkili Tedarikçi (Opsiyonel)
                  <div className="mt-1.5">
                    <SearchableCariSelect
                      parties={parties}
                      filterPartyTypes={["TEDARIKCI"]}
                      value={v.supplierId}
                      onChange={(id) => set("supplierId", id)}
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
                      value={v.customerId}
                      onChange={(id) => set("customerId", id)}
                      formBinding="customerId"
                      allowEmpty
                      emptyLabel="Seçiniz..."
                      inputClassName={inputCls}
                    />
                  </div>
                </label>
                
                <div className="sm:col-span-2">
                  <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    Ek Notlar (Opsiyonel)
                    <textarea name="note" rows={2} value={v.note} onChange={(e) => set("note", e.target.value)} placeholder="Tedarikçi bilgisi veya özel bir talep..." className={`mt-1.5 resize-none ${inputCls}`} />
                  </label>
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
                  {error}
                </p>
              )}
              
              <div className="mt-8 flex items-center justify-end gap-3 border-t border-slate-100 pt-5 dark:border-white/10">
                {draftOn && <FormDraftHint warn={draft.warn} />}
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/10"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="erp-btn-primary px-6 py-2.5 disabled:opacity-60"
                >
                  {pending ? "Kaydediliyor..." : "Talebi Oluştur"}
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