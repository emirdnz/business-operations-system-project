"use client";

import { useState, useTransition } from "react";
import MoneyInput from "@/components/MoneyInput";
import { useModalState } from "@/hooks/useModalState";
import { Settings2, Trash2 } from "lucide-react";
import { updateMaterial, softDeleteMaterial } from "../actions";
import { useRouter } from "next/navigation";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { MATERIAL_CATEGORY, MATERIAL_UNITS } from "@/lib/constants";

function withCurrent(list: { value: string; label: string }[], current: string) {
  return current && !list.some((o) => o.value === current) ? [...list, { value: current, label: current }] : list;
}

export default function EditMaterialForm({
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
    netWeightGr?: number | null;
  };
}) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await updateMaterial(material.id, formData);
      if (res?.ok) {
        showToast("Hammadde güncellendi.", "success");
        closeAfterSave();
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const res = await softDeleteMaterial(material.id);
      if (res?.ok) {
        showToast("Hammadde arşive kaldırıldı.", "success");
        router.push("/modul/stok");
      } else {
        showToast(res?.error ?? "Bir hata oluştu.", "error");
      }
    });
  }

  return (
    <>
      <div className="flex gap-2">
        <button
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Settings2 className="h-4 w-4" />
          Düzenle
        </button>
        <button
          onClick={() => setDeleteOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-100 dark:border-rose-900/30 dark:bg-rose-900/10 dark:text-rose-400 dark:hover:bg-rose-900/20"
        >
          <Trash2 className="h-4 w-4" />
          Sil
        </button>
      </div>

      <Modal {...modalProps} title="Malzeme Düzenle">
        <form action={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" {...formProps}>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Malzeme Adı *
            <input
              name="name"
              required
              defaultValue={material.name}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Malzeme Kodu (Değiştirilemez)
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
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {withCurrent(MATERIAL_CATEGORY, material.category).map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Birim *
            <select
              name="unit"
              defaultValue={material.unit}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {withCurrent(
                MATERIAL_UNITS.map((u) => ({ value: u, label: u })),
                material.unit,
              ).map((u) => (
                <option key={u.value} value={u.value}>{u.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
            Kritik Stok Seviyesi
            <MoneyInput
              name="criticalLevel"
              maxVal={1000000}
              placeholder="0"
              defaultValue={material.criticalLevel}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          {(material.category === "URUN" || material.category === "YARI_MAMUL") && (
            <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">
              İşlenmiş net ağırlık (gr)
              <MoneyInput
                name="netWeightGr"
                maxVal={100000}
                placeholder="Bilinmiyorsa boş"
                defaultValue={material.netWeightGr ?? ""}
                className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </label>
          )}
          <label className="sm:col-span-2 text-sm font-medium text-slate-700 dark:text-zinc-300">
            Notlar
            <textarea
              name="notes"
              rows={2}
              defaultValue={material.notes || ""}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100 resize-none"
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

      <Modal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} title="Hammaddeyi Sil">
        <div className="p-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">{material.name}</strong> adlı malzemeyi silmek (arşive kaldırmak) istediğinize emin misiniz? Bu işlem stok hareketlerini silmez.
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
