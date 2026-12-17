"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Settings2, Trash2 } from "lucide-react";
import { updateTool, softDeleteTool } from "./actions";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { ERP_FIELD } from "@/lib/ui-classes";
import MoneyInput from "@/components/MoneyInput";

export default function EditToolModal({
  material,
}: {
  material: {
    id: string;
    code: string;
    name: string;
    category: string;
    unit: string;
    criticalLevel: number;
    notes: string | null;
  };
}) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await updateTool(material.id, formData);
      if (res?.ok) {
        showToast("Kesici takım / Sarf güncellendi.", "success");
        closeAfterSave();
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const res = await softDeleteTool(material.id);
      if (res?.ok) {
        showToast("Kayıt arşive kaldırıldı.", "success");
        setDeleteOpen(false);
      } else {
        showToast(res?.error ?? "Bir hata oluştu.", "error");
      }
    });
  }

  return (
    <>
      <div className="flex gap-1">
        <button
          onClick={openModal}
          className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-sky-600 dark:hover:bg-white/5 dark:hover:text-sky-400"
          title="Düzenle"
        >
          <Settings2 className="h-4 w-4" />
        </button>
        <button
          onClick={() => setDeleteOpen(true)}
          className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-white/5 dark:hover:text-rose-400"
          title="Sil"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <Modal {...modalProps} title="Takım / Sarf Düzenle">
        <form action={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" {...formProps}>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Ad *
            <input
              name="name"
              required
              defaultValue={material.name}
              className={`mt-1 ${ERP_FIELD}`}
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Kod (Değiştirilemez)
            <input
              name="code"
              readOnly
              defaultValue={material.code}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm outline-none dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-400 opacity-70"
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Kategori *
            <select
              name="category"
              defaultValue={material.category}
              className={`mt-1 ${ERP_FIELD}`}
            >
              <option value="KESICI_TAKIM">Kesici Takım</option>
              <option value="SARF">Sarf Malzeme</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Birim *
            <select
              name="unit"
              defaultValue={material.unit}
              className={`mt-1 ${ERP_FIELD}`}
            >
              <option value="adet">Adet</option>
              <option value="kutu">Kutu</option>
              <option value="paket">Paket</option>
              <option value="kg">Kilogram (kg)</option>
              <option value="metre">Metre (m)</option>
              <option value="litre">Litre (L)</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Kritik Stok Seviyesi
            <MoneyInput
              name="criticalLevel"
              defaultValue={material.criticalLevel}
              maxVal={1000000}
              placeholder="0"
              className={`mt-1 ${ERP_FIELD}`}
            />
          </label>
          <label className="sm:col-span-2 text-sm font-medium text-slate-700 dark:text-zinc-300">
            Notlar
            <textarea
              name="notes"
              rows={2}
              defaultValue={material.notes || ""}
              className={`mt-1 ${ERP_FIELD} resize-none`}
            />
          </label>

          {error && <p className="sm:col-span-2 text-sm text-rose-600">{error}</p>}
          <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
            <button
              type="button"
              onClick={() => void requestClose()}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {pending ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} title="Kaydı Sil">
        <div className="p-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">{material.name}</strong> adlı malzemeyi silmek istediğinize emin misiniz?
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
            >
              İptal
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={handleDelete}
              className="rounded-md bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {pending ? "Siliniyor..." : "Evet, Sil"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
