"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { createScrapSale } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";
import { clampNumberInput } from "@/lib/auto-format";

export default function ScrapSaleForm({ parties = [] }: { parties?: CariPartyOption[] }) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [customerId, setCustomerId] = useState("");

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createScrapSale(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button
        onClick={openModal}
        className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700 transition hover:bg-amber-100"
      >
        <Plus className="h-4 w-4" />
        Talaş Geliri Ekle
      </button>

      <Modal {...modalProps} title="Talaş / Hurda Geliri">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
              <label className="text-xs font-medium text-slate-500">
                Ağırlık (kg) *
                <input name="weightKg" type="number" min="0" max={1000000} step="any" required onChange={(e) => clampNumberInput(e, 1000000)} className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-xs font-medium text-slate-500">
                Birim Fiyat (₺/kg)
                <MoneyInput name="unitPrice" className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-xs font-medium text-slate-500">
                Cari — Müşteri (Opsiyonel)
                <div className="mt-1">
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
              <label className="text-xs font-medium text-slate-500">
                Alıcı (Diğer/Farklı)
                <input name="buyer" maxLength={100} className={`mt-1 ${inputCls}`} placeholder="Kayıtlı olmayan alıcı..." />
              </label>
              <label className="flex items-center gap-2 self-end text-sm text-slate-600">
                <input name="isOfficial" type="checkbox" className="h-4 w-4 rounded border-slate-300" />
                Resmi (faturalı)
              </label>
              <label className="sm:col-span-2 text-xs font-medium text-slate-500">
                Not
                <input name="note" maxLength={500} className={`mt-1 ${inputCls}`} />
              </label>

              {error && (
                <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
              )}
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => void requestClose()} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Vazgeç</button>
                <button type="submit" disabled={pending} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-amber-700 disabled:opacity-60">
                  {pending ? "Kaydediliyor..." : "Deftere Ekle"}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </>
  );
}