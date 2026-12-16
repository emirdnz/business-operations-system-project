"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { createCheckMovement } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import KurAlani from "@/components/KurAlani";
import type { CariPartyOption } from "@/lib/quote-party";

export default function NewCheckForm({ parties = [] }: { parties?: CariPartyOption[] }) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [partyValue, setPartyValue] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [direction, setDirection] = useState("GELIR");
  const [currency, setCurrency] = useState("TRY");

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^0-9,]/g, "");
    
    const numericVal = val.replace(/,/g, "."); 
    setAmountRaw(numericVal);

    if (!val) {
      setAmountDisplay("");
      return;
    }

    const parts = val.split(",");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    setAmountDisplay(parts.join(","));
  };

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createCheckMovement(formData);
      if (res?.ok) {
        closeAfterSave();
        setPartyValue("");
        setDirection("GELIR");
        setCurrency("TRY");
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  return (
    <>
      <button
        onClick={openModal}
        className="erp-btn-primary"
      >
        <Plus className="h-4 w-4" />
        Yeni Çek/Senet Ekle
      </button>

      <Modal {...modalProps} title="Yeni Çek & Senet Girişi">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <label className="text-xs font-medium text-slate-500">
          İşlem Yönü *
          <select name="direction" value={direction} onChange={(e) => setDirection(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="GELIR">Müşteriden Alınan (Gelir)</option>
            <option value="GIDER">Tedarikçiye Verilen (Gider)</option>
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Evrak Türü *
          <select name="method" defaultValue="CEK" className={`mt-1 ${inputCls}`}>
            <option value="CEK">Çek</option>
            <option value="SENET">Senet</option>
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500 sm:col-span-2">
          İlgili Cari (Müşteri / Tedarikçi)
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              value={partyValue}
              onChange={(v) => setPartyValue(v)}
              formBinding="legacy-tr"
              allowEmpty
              emptyLabel="— Cari Yok —"
              inputClassName={inputCls}
            />
          </div>
        </label>

        <label className="text-xs font-medium text-slate-500 sm:col-span-2">
          Keşideci & Banka Şubesi *
          <input name="description" required placeholder="örn. Akbank / Dudullu Şb. - Kanca El Aletleri" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Seri No
          <input name="serialNo" placeholder="Örn. 123456789" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Tutar *
          <input 
            type="text"
            required
            placeholder="örn. 150.000,00" 
            className={`mt-1 ${inputCls}`} 
            value={amountDisplay}
            onChange={handleAmountChange}
          />
          <input type="hidden" name="amount" value={amountRaw} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Vade Tarihi *
          <input name="dueDate" required type="date" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Para Birimi
          <select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="TRY">TRY</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </label>
        {currency !== "TRY" && (
          <label className="text-xs font-medium text-slate-500">
            Kur (1 {currency} = ? TL)
            <KurAlani currency={currency} yon={direction === "GIDER" ? "satis" : "alis"} className={`mt-1 ${inputCls}`} />
          </label>
        )}

        {error && <p className="sm:col-span-2 text-sm text-rose-600">{error}</p>}

        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" onClick={requestClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
            Vazgeç
          </button>
          <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
            {pending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
            </form>
          );
        })()}
      </Modal>
    </>
  );
}
