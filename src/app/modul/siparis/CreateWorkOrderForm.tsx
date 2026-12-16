"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, GripVertical, Factory } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { DEFAULT_ROUTING } from "@/lib/constants";
import { createWorkOrder } from "@/app/modul/is-emri/actions";

export default function CreateWorkOrderForm({
  orderId,
  orderNo,
  onClose,
  machines,
  employees,
  boms
}: {
  orderId: string;
  orderNo: string;
  onClose: () => void;
  machines: { id: string; label: string }[];
  employees: { id: string; label: string }[];
  boms: { id: string; label: string; orderId?: string | null }[];
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  const inputCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-zinc-500 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]";

  function handleSubmit(formData: FormData) {
    formData.set("orderId", orderId);
    
    startTransition(async () => {
      const res = await createWorkOrder(formData);
      if (res?.ok) {
        showToast("İş emri başarıyla oluşturuldu.", "success");
        onClose();
      } else {
        showToast(res?.error ?? "İş emri oluşturulamadı.", "error");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-zinc-950/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)] text-left flex flex-col">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
            <Factory className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 dark:text-[var(--color-heading)] text-lg leading-tight">
              İş Emri Aç
            </h3>
            <p className="text-xs text-slate-500">Sipariş: {orderNo}</p>
          </div>
        </div>

        <form action={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-medium text-slate-500">
              Planlanan Başlangıç
              <input name="plannedStart" type="date" className={`mt-1.5 ${inputCls}`} required />
            </label>
            <label className="text-xs font-medium text-slate-500">
              Planlanan Bitiş (Termin)
              <input name="plannedEnd" type="date" className={`mt-1.5 ${inputCls}`} />
            </label>
            <label className="sm:col-span-2 text-xs font-medium text-slate-500">
              İş Emri Notu
              <textarea name="notes" rows={2} className={`mt-1.5 ${inputCls}`} placeholder="Örn: 2 toleransında kalması önemli..."></textarea>
            </label>
            <label className="sm:col-span-2 text-xs font-medium text-slate-500">
              Kullanılacak Ürün Reçetesi (BOM)
              <select name="bomId" defaultValue="" className={`mt-1.5 ${inputCls}`}>
                <option value="">Seçilmedi (İsteğe bağlı)</option>
                {boms.map((b) => (
                  <option key={b.id} value={b.id}>{b.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
            <div className="mb-3">
              <h4 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">Makine ve Operatör Seçimi</h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-xs font-medium text-slate-500">
                Makine (CNC) *
                <select name="machineId" required defaultValue="" className={`mt-1.5 ${inputCls}`}>
                  <option value="" disabled>Makine seçin...</option>
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-slate-500">
                Operatör *
                <select name="operator" required defaultValue="" className={`mt-1.5 ${inputCls}`}>
                  <option value="" disabled>Operatör seçin...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.label}</option>
                  ))}
                </select>
              </label>
            </div>
            
            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
              Not: İş emri oluşturulduğunda bu makine ve operatör için tek bir "Genel Üretim" adımı eklenecektir.
            </p>
          </div>

          <div className="mt-4 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-medium text-zinc-100 shadow-sm hover:bg-sky-700 disabled:opacity-60"
            >
              {pending ? "Oluşturuluyor..." : "İş Emrini Başlat"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
