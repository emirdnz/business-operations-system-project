"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { MAINTENANCE_TYPE } from "@/lib/constants";
import { clampNumberInput } from "@/lib/auto-format";
import { createMaintenance } from "./actions";

type MachineOption = { id: string; label: string };

export default function NewMaintenanceForm({ machines }: { machines: MachineOption[] }) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createMaintenance(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  

  

  

  return (
    <>
      <button onClick={openModal} className="erp-btn-primary">
        <Plus className="h-4 w-4" />
        Bakım / Arıza Kaydı
      </button>

      <Modal {...modalProps} title="Yeni Bakım / Arıza Kaydı">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <label className="text-xs font-medium text-slate-500">
          Makine *
          <select name="machineId" required defaultValue="" className={`mt-1 ${inputCls}`}>
            <option value="" disabled>Makine seçin...</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Tip
          <select name="type" defaultValue="PLANLI" className={`mt-1 ${inputCls}`}>
            {MAINTENANCE_TYPE.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Tarih
          <input name="date" type="date" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Teknisyen
          <input name="technician" placeholder="örn. dış servis / Ahmet" maxLength={100} className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Duruş Süresi (saat)
          <input name="downtimeHours" type="number" min="0" max={10000} step="any" onChange={(e) => clampNumberInput(e, 10000)} className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Maliyet (₺)
          <MoneyInput name="cost" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Açıklama
          <input name="description" maxLength={300} className={`mt-1 ${inputCls}`} />
        </label>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Değişen Parçalar
          <input name="partsReplaced" placeholder="örn. spindle rulmanı, hidrolik hortum" maxLength={300} className={`mt-1 ${inputCls}`} />
        </label>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}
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