"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { ArrowDownUp, X } from "lucide-react";
import { MOVEMENT_TYPE } from "@/lib/constants";
import { createMovement } from "./actions";
import Modal from "@/components/Modal";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";
import { clampNumberInput } from "@/lib/auto-format";

type MaterialOption = { id: string; code: string; name: string; unit: string };
type OrderOption = { id: string; orderNo: string; customerId: string | null; customerName: string | null };

export default function MovementForm({
  materials,
  parties = [],
  orders = [],
}: {
  materials: MaterialOption[];
  parties?: CariPartyOption[];
  orders?: OrderOption[];
}) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [type, setType] = useState("GIRIS");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [supplierId, setSupplierId] = useState("");

  const selectedOrder = orders.find(o => o.id === selectedOrderId);

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createMovement(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button
        onClick={openModal}
        disabled={materials.length === 0}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-700 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <ArrowDownUp className="h-4 w-4" />
        Stok Hareketi
      </button>

      <Modal {...modalProps} title="Stok Hareketi (Giriş / Çıkış)">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
              <label className="sm:col-span-2 text-xs font-medium text-slate-500">
                Malzeme *
                <select name="materialId" required defaultValue="" className={`mt-1 ${inputCls}`}>
                  <option value="" disabled>Malzeme seçin...</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.code})</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-500">
                Hareket Tipi
                <select name="type" value={type} onChange={(e) => setType(e.target.value)} className={`mt-1 ${inputCls}`}>
                  {MOVEMENT_TYPE.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-500">
                Referans Tipi
                <select name="referenceType" defaultValue="MANUEL" className={`mt-1 ${inputCls}`}>
                  <option value="MANUEL">Manuel</option>
                  <option value="SIPARIS">Sipariş</option>
                  <option value="SATINALMA">Satın Alma</option>
                  <option value="FIRE">Fire</option>
                  <option value="SAYIM">Sayım</option>
                </select>
              </label>
              <label className="text-xs font-medium text-slate-500">
                Miktar *
                <input name="quantity" type="number" min="0.01" max={1000000} step="any" required onChange={(e) => clampNumberInput(e, 1000000)} className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-xs font-medium text-slate-500">
                Lot / Seri No
                <input name="lotNo" maxLength={30} className={`mt-1 ${inputCls}`} />
              </label>

              {type === "GIRIS" && (
                <label className="sm:col-span-2 text-xs font-medium text-slate-500">
                  Tedarikçi (Cari)
                  <div className="mt-1">
                    <SearchableCariSelect
                      parties={parties}
                      filterPartyTypes={["TEDARIKCI"]}
                      value={supplierId}
                      onChange={(id) => setSupplierId(id)}
                      formBinding="supplierId"
                      allowEmpty
                      emptyLabel="(Yok)"
                      inputClassName={inputCls}
                    />
                  </div>
                </label>
              )}

              {type === "CIKIS" && (
                <>
                  <label className="text-xs font-medium text-slate-500">
                    Sipariş
                    <select 
                      name="orderId" 
                      value={selectedOrderId} 
                      onChange={e => setSelectedOrderId(e.target.value)}
                      className={`mt-1 ${inputCls}`}
                    >
                      <option value="">(Yok)</option>
                      {orders.map(o => (
                        <option key={o.id} value={o.id}>{o.orderNo}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-medium text-slate-500">
                    Müşteri
                    <input 
                      readOnly 
                      value={selectedOrder?.customerName || ""} 
                      placeholder="Otomatik..." 
                      className={`mt-1 ${inputCls} bg-slate-50 cursor-not-allowed`} 
                    />
                    <input type="hidden" name="customerId" value={selectedOrder?.customerId || ""} />
                  </label>
                </>
              )}

              <label className="text-xs font-medium text-slate-500">
                Birim Fiyat (ops.)
                <MoneyInput name="unitPrice" className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-xs font-medium text-slate-500">
                Not
                <input name="note" maxLength={500} className={`mt-1 ${inputCls}`} />
              </label>

              {error && (
                <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
              )}
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => void requestClose()} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Vazgeç</button>
                <button type="submit" disabled={pending} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60">
                  {pending ? "Kaydediliyor..." : "Hareketi Kaydet"}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </>
  );
}