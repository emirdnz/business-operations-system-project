"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { createShiftAssignment } from "./actions";

type Option = { id: string; name: string };

interface NewShiftFormProps {
  employees: Option[];
  machines: Option[];
  workOrders: Option[];
  shiftTemplates: Option[];
}

export default function NewShiftForm({
  employees,
  machines,
  workOrders,
  shiftTemplates,
}: NewShiftFormProps) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createShiftAssignment(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <button onClick={openModal} className="erp-btn-primary">
        <Plus className="h-4 w-4" />
        Yeni Kapasite Planı
      </button>

      <Modal {...modalProps} title="Yeni Kapasite/Vardiya Planı">
        <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
          <label className="text-xs font-medium text-slate-500 sm:col-span-2">
            Vardiya Şablonu *
            <select name="shiftTemplateId" required defaultValue="" className={`mt-1 ${inputCls}`}>
              <option value="" disabled>Vardiya seçin...</option>
              {shiftTemplates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-500">
            Tarih *
            <input name="date" type="date" required defaultValue={today} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="text-xs font-medium text-slate-500">
            Planlanan Net Süre (dk)
            <input name="plannedNetMinutes" type="number" min="0" placeholder="540" className={`mt-1 ${inputCls}`} />
          </label>
          <label className="text-xs font-medium text-slate-500">
            Çalışan
            <select name="employeeId" defaultValue="" className={`mt-1 ${inputCls}`}>
              <option value="">— seçilmedi —</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-500">
            Tezgah / Makine
            <select name="machineId" defaultValue="" className={`mt-1 ${inputCls}`}>
              <option value="">— seçilmedi —</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-500 sm:col-span-2">
            İş Emri
            <select name="workOrderId" defaultValue="" className={`mt-1 ${inputCls}`}>
              <option value="">— yok —</option>
              {workOrders.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-500 sm:col-span-2">
            Not
            <input name="note" placeholder="Plan açıklaması" className={`mt-1 ${inputCls}`} />
          </label>

          {error && (
            <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-950/20 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="sm:col-span-2 mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => void requestClose()}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-neutral-800"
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
      </Modal>
    </>
  );
}
