"use client";

import { useTransition } from "react";
import { Plus, Bell } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { addCustomerActivity } from "../actions";
import { ERP_FIELD } from "@/lib/ui-classes";

export default function ActivityForm({ customerId, supplierId }: { customerId?: string; supplierId?: string }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  const inputCls = ERP_FIELD;

  return (
    <form
      action={(fd) => {
        startTransition(async () => {
          const res = await addCustomerActivity(fd);
          if (res?.ok) showToast("Etkileşim kaydedildi", "success");
          else showToast(res?.error ?? "Kaydedilemedi", "error");
        });
      }}
      className="erp-card rounded-2xl p-5"
    >
      {customerId && <input type="hidden" name="customerId" value={customerId} />}
      {supplierId && <input type="hidden" name="supplierId" value={supplierId} />}
      <p className="mb-4 text-sm font-semibold text-slate-800 dark:text-[var(--color-heading)]">Yeni Etkileşim Kaydı</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium text-slate-500">
          Tür
          <select name="type" defaultValue="GORUSME" className={`mt-1 ${inputCls}`}>
            <option value="GORUSME">Görüşme</option>
            <option value="EMAIL">E-posta</option>
            <option value="CIZIM">Teknik Çizim</option>
            <option value="NOT">Not</option>
          </select>
        </label>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Başlık *
          <input name="title" required placeholder="Örn. Takip araması" className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Bell className="h-3.5 w-3.5" /> Hatırlatma Tarihi
          </span>
          <input name="reminderDate" type="date" className={`mt-1 ${inputCls}`} />
          <span className="mt-1 block text-[10px] text-slate-400">Gelecekte yapılacak iş için hatırlatıcı</span>
        </label>
      </div>

      <label className="mt-4 block text-xs font-medium text-slate-500">
        Detay (opsiyonel)
        <textarea name="detail" rows={2} placeholder="Görüşme notları, yapılacaklar..." className={`mt-1 ${inputCls}`} />
      </label>

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-zinc-900 disabled:opacity-60 transition-all shadow-sm"
        >
          <Plus className="h-4 w-4" /> Ekle
        </button>
      </div>
    </form>
  );
}
