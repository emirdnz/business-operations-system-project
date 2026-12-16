"use client";

import { useTransition, useState } from "react";
import { Plus, Save } from "lucide-react";
import { useModalState } from "@/hooks/useModalState";
import Modal from "@/components/Modal";
import { ERP_BTN_PRIMARY, ERP_FIELD } from "@/lib/ui-classes";
import { createShiftTemplate } from "./actions";

export default function AddShiftTemplateModal({
  label = "Şablon Ekle",
  triggerClassName = "inline-flex items-center gap-1.5 rounded bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-400 dark:hover:bg-sky-500/25 transition-colors",
}: {
  label?: string;
  triggerClassName?: string;
} = {}) {
  const { open, openModal, modalProps, closeAfterSave } = useModalState();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const res = await createShiftTemplate(formData);
      if (res.ok) {
        closeAfterSave();
      } else {
        setError(res.error || "Şablon eklenirken bir hata oluştu.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className={triggerClassName}
      >
        <Plus className="h-3.5 w-3.5" />
        {label}
      </button>

      <Modal {...modalProps} title="Yeni Vardiya Şablonu">
        <form onSubmit={handleSubmit} className="p-4">
          <div className="space-y-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Şablon Adı
              <input
                required
                name="name"
                placeholder="Örn: Gündüz, Gece, 08-16"
                className={`${ERP_FIELD} mt-1`}
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Başlangıç Saati
                <input
                  required
                  type="time"
                  name="startTime"
                  defaultValue="08:00"
                  className={`${ERP_FIELD} mt-1`}
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Bitiş Saati
                <input
                  required
                  type="time"
                  name="endTime"
                  defaultValue="18:00"
                  className={`${ERP_FIELD} mt-1`}
                />
              </label>
            </div>
            
            {error && <p className="text-sm text-rose-500">{error}</p>}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className={`${ERP_BTN_PRIMARY} inline-flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Save className="h-4 w-4" />
              {pending ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
