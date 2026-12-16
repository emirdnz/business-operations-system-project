"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { createTaxSchedule } from "./actions";

export default function NewTaxForm() {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createTaxSchedule(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  

  

  

  return (
    <>
      <button
        onClick={openModal}
        className="erp-btn-primary"
      >
        <Plus className="h-4 w-4" />
        Yeni Vergi / SGK Kalemi
      </button>

      <Modal {...modalProps} title="Yeni SGK / Vergi Yükümlülüğü Ekle">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <label className="text-xs font-medium text-slate-500">
          Beyanname / Yükümlülük Adı *
          <input name="name" required placeholder="örn. Mayıs Dönemi KDV Beyannamesi" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Son Ödeme Günü (Vade) *
          <input name="dueDate" required type="date" className={`mt-1 ${inputCls}`} defaultValue={new Date().toISOString().slice(0, 10)} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Tutar *
          <input name="amount" required placeholder="örn. 86.500 TL" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Durum
          <select name="status" defaultValue="Ödenmedi" className={`mt-1 ${inputCls}`}>
            <option value="Ödenmedi">Ödenmedi</option>
            <option value="Ödendi">Ödendi</option>
          </select>
        </label>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Açıklama / Makbuz Notu
          <input name="notes" placeholder="örn. Yapı Kredi Bankası kanalıyla ödendi." className={`mt-1 ${inputCls}`} />
        </label>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 dark:bg-rose-950/20 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>
        )}
        
        <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
          <button
            type="button"
            onClick={() => void requestClose()}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 transition hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60"
          >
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