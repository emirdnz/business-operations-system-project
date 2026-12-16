"use client";

import { useState, useTransition, useEffect, useId, useCallback } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Edit2 } from "lucide-react";
import Modal from "@/components/Modal";
import { MATERIAL_CATEGORY, MATERIAL_UNITS } from "@/lib/constants";
import { updateMaterial, getMaterialMatches } from "./actions";
import type { EslesmeSatiri } from "@/lib/stok-liste";
import { useToast } from "@/components/ToastProvider";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import CustomerPartManager from "./components/CustomerPartManager";

export default function EditMaterialModal({ material, parties = [] }: { material: any, parties?: any[] }) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const [category, setCategory] = useState(material.category);
  const formId = useId();

  useEffect(() => {
    if (open) setCategory(material.category);
  }, [open, material.category]);

  const [parts, setParts] = useState<EslesmeSatiri[] | null>(null);
  const loadParts = useCallback(() => {
    getMaterialMatches(material.id).then((r) => {
      if (r.ok) setParts(r.rows);
      else showToast(r.error, "error");
    });
  }, [material.id, showToast]);
  useEffect(() => {
    if (open) {
      setParts(null);
      loadParts();
    }
  }, [open, loadParts]);

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateMaterial(material.id, formData);
      if (res?.ok) {
        closeAfterSave();
        showToast("Malzeme güncellendi", "success");
      } else {
        showToast(res?.error ?? "Bir hata oluştu", "error");
      }
    });
  }

  const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

  return (
    <>
      <button
        onClick={openModal}
        title="Düzenle"
        className="inline-flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-sky-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-sky-400 transition"
      >
        <Edit2 className="h-4 w-4" />
      </button>

      <Modal {...modalProps} title="Malzemeyi Düzenle">
        <form id={formId} action={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" {...formProps}>
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Malzeme Adı *
            <input name="name" required defaultValue={material.name} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Ürün Kodu
            <input name="code" defaultValue={material.code} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Müşteri/Tedarikçi&apos;nin Ürün Kodu Tanımlaması
            <input name="partyProductCode" defaultValue={material.partyProductCode || ""} placeholder="Örn: FL-001" className={`mt-1 ${inputCls}`} />
          </label>
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Kategori
            <select 
              name="category" 
              value={category} 
              onChange={(e) => setCategory(e.target.value)} 
              className={`mt-1 ${inputCls}`}
            >
              {MATERIAL_CATEGORY.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Birim
            <select name="unit" defaultValue={material.unit} className={`mt-1 ${inputCls}`}>
              {MATERIAL_UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </label>

          {(category === "URUN" || category === "HAMMADDE") && (
            <label className="sm:col-span-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
              Hammadde Cinsi (Opsiyonel)
              <select name="rawMaterial" defaultValue={material.rawMaterial || ""} className={`mt-1 ${inputCls}`}>
                <option value="">Seçilmedi</option>
                {MATERIAL_TYPES.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </label>
          )}

          {(category === "HAMMADDE" || category === "YARI_MAMUL") && (
            <label className="sm:col-span-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
              Çubuk Boyu (mm) — Opsiyonel
              <input
                name="barLengthMm"
                type="number"
                min="0"
                max={20000}
                step="1"
                placeholder="Örn: 3000"
                defaultValue={material.barLengthMm ?? ""}
                className={`mt-1 ${inputCls}`}
              />
              <span className="mt-1 block text-[10px] text-slate-400 dark:text-zinc-500">
                Tedarikçiden gelen tek çubuğun boyu. Boş bırakılırsa Maliyet
                Ayarları&apos;ndaki varsayılan boy uygulanır.
              </span>
            </label>
          )}

          {(category === "URUN" || category === "YARI_MAMUL") && (
            <label className="sm:col-span-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
              İşlenmiş Net Ağırlık (gr) — Opsiyonel
              <input
                name="netWeightGr"
                type="number"
                min="0"
                max={100000}
                step="any"
                placeholder="Örn: 42,5"
                defaultValue={material.netWeightGr ?? ""}
                className={`mt-1 ${inputCls}`}
              />
              <span className="mt-1 block text-[10px] text-slate-400 dark:text-zinc-500">
                Bitmiş parçanın ağırlığı (teknik resimden ya da üretimde tartarak). Teklifte bu ürün
                seçilince net ağırlık buradan dolar; pirinçte talaş iadesi bununla hesaplanır.
              </span>
            </label>
          )}

          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Kritik Seviye
            <input name="criticalLevel" type="number" min="0" step="any" defaultValue={material.criticalLevel} className={`mt-1 ${inputCls}`} />
          </label>

        </form>

        <CustomerPartManager material={material} parts={parts} onChanged={loadParts} parties={parties} instantSaveNote />

        <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
          <button type="button" onClick={() => void requestClose()} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800">Kapat</button>
          <button type="submit" form={formId} disabled={pending} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60">
            {pending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </Modal>
    </>
  );
}
