"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { DOC_TYPE } from "@/lib/constants";
import { createDocument } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";

type Option = { id: string; label: string };

export default function NewDocumentForm({
  parties,
  orders,
}: {
  parties: CariPartyOption[];
  orders: Option[];
}) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [customerId, setCustomerId] = useState("");

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createDocument(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  

  

  

  return (
    <>
      <button onClick={openModal} className="erp-btn-primary">
        <Plus className="h-4 w-4" />
        Yeni Belge
      </button>

      <Modal {...modalProps} title="Yeni Belge / Teknik Çizim">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Belge Adı *
          <input name="name" required placeholder="örn. Flanş_Rev2.dxf" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Tip
          <select name="type" defaultValue="DXF" className={`mt-1 ${inputCls}`}>
            {DOC_TYPE.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Versiyon
          <input name="version" type="number" min="1" defaultValue="1" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Cari — Müşteri
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              filterPartyTypes={["MUSTERI"]}
              value={customerId}
              onChange={(id) => setCustomerId(id)}
              formBinding="customerId"
              allowEmpty
              emptyLabel="— yok —"
              inputClassName={inputCls}
            />
          </div>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Sipariş
          <select name="orderId" defaultValue="" className={`mt-1 ${inputCls}`}>
            <option value="">— yok —</option>
            {orders.map((o) => (<option key={o.id} value={o.id}>{o.label}</option>))}
          </select>
        </label>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Dosya Yolu / Bağlantı
          <input name="filePath" placeholder="örn. \\sunucu\cizimler\flans_rev2.dxf veya URL" className={`mt-1 ${inputCls}`} />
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