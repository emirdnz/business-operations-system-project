"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { MATERIAL_UNITS } from "@/lib/constants";
import { createTool } from "./actions";
import MoneyInput from "@/components/MoneyInput";

export default function NewToolForm() {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createTool(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  

  

  

  return (
    <>
      <button onClick={openModal} className="erp-btn-primary">
        <Plus className="h-4 w-4" />
        Yeni Takım / Sarf
      </button>

      <Modal {...modalProps} title="Yeni Kesici Takım / Sarf Malzeme">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Ad *
          <input name="name" required placeholder="örn. CNMG 120408 Insert" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Kategori
          <select name="category" defaultValue="KESICI_TAKIM" className={`mt-1 ${inputCls}`}>
            <option value="KESICI_TAKIM">Kesici Takım</option>
            <option value="SARF">Sarf Malzeme</option>
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Birim
          <select name="unit" defaultValue="adet" className={`mt-1 ${inputCls}`}>
            {MATERIAL_UNITS.map((u) => (<option key={u} value={u}>{u}</option>))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Mevcut Stok
          <MoneyInput name="currentStock" maxVal={1000000} placeholder="0" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Kritik Seviye
          <MoneyInput name="criticalLevel" maxVal={1000000} placeholder="0" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Not
          <input name="notes" className={`mt-1 ${inputCls}`} />
        </label>

        {error && <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" onClick={() => void requestClose()} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Vazgeç</button>
          <button type="submit" disabled={pending} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60">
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