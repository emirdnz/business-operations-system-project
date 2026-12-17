"use client";

import { useState, useTransition, useEffect } from "react";
import { X, Plus, Trash2, Layers } from "lucide-react";
import { updateBom } from "./actions";
import { useToast } from "@/components/ToastProvider";
import { ERP_FIELD } from "@/lib/ui-classes";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";

type ComponentData = {
  id?: string;
  materialId: string;
  material: { name: string; unit: string };
  quantityPer: number;
};

type BomData = {
  id: string;
  productName: string;
  description?: string | null;
  outputQty: number;
  components: ComponentData[];
};

export default function EditBomModal({
  bom,
  materials,
  onClose
}: {
  bom: BomData;
  materials: { id: string; name: string; unit: string; currentStock?: number | null }[];
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  const [productName, setProductName] = useState(bom.productName);
  const [description, setDescription] = useState(bom.description || "");
  const [outputQty, setOutputQty] = useState(bom.outputQty);
  const [rows, setRows] = useState<{ materialId: string; quantityPer: number }[]>(
    bom.components.map(c => ({ materialId: c.materialId, quantityPer: c.quantityPer }))
  );

  function handleSave() {
    if (!productName.trim()) {
      showToast("Ürün adı zorunludur.", "error");
      return;
    }
    if (rows.some(r => !r.materialId)) {
      showToast("Lütfen tüm malzemeleri seçin.", "error");
      return;
    }

    startTransition(async () => {
      const res = await updateBom(bom.id, {
        productName,
        description,
        outputQty,
        components: rows
      });
      if (res.ok) {
        showToast("Reçete başarıyla güncellendi.", "success");
        onClose();
      } else {
        showToast(res.error || "Bir hata oluştu.", "error");
      }
    });
  }

  const inputCls = ERP_FIELD;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl erp-card flex flex-col max-h-[90vh] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4 dark:border-white/[0.04] dark:bg-zinc-900/20">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800 dark:text-zinc-100">Reçeteyi Düzenle</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Reçete içerik ve bilgilerini güncelleyin.</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-300">Ürün Adı</label>
              <input type="text" value={productName} onChange={e => setProductName(e.target.value)} className={inputCls} />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-300">Açıklama (Opsiyonel)</label>
              <input type="text" value={description} onChange={e => setDescription(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-300">Üretim Miktarı</label>
              <div className="flex items-center gap-2">
                <FormattedNumberInput placeholder="0" value={outputQty} onChange={(n: number) => setOutputQty(n)} maxVal={1000000} className={inputCls} />
                <span className="text-sm text-slate-500">adet</span>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700 dark:text-zinc-300">Malzemeler</label>
              <button
                type="button"
                onClick={() => setRows([...rows, { materialId: "", quantityPer: 1 }])}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400"
              >
                <Plus className="h-3 w-3" />
                Malzeme Ekle
              </button>
            </div>
            
            <div className="space-y-2">
              {rows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={row.materialId}
                    onChange={e => {
                      const newRows = [...rows];
                      newRows[idx].materialId = e.target.value;
                      setRows(newRows);
                    }}
                    className={`flex-1 ${inputCls}`}
                  >
                    <option value="">— Seçiniz —</option>
                    {materials.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                  
                  <div className="flex w-32 items-center gap-2">
                    <FormattedNumberInput placeholder="0"
                      value={row.quantityPer}
                      maxVal={1000000}
                      onChange={(n: number) => {
                        const newRows = [...rows];
                        newRows[idx].quantityPer = n;
                        setRows(newRows);
                      }}
                      className={inputCls}
                    />
                    <span className="text-xs text-slate-400 w-6">
                      {row.materialId ? materials.find(m => m.id === row.materialId)?.unit : "-"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const newRows = rows.filter((_, i) => i !== idx);
                      setRows(newRows);
                    }}
                    className="p-2 text-rose-400 hover:text-rose-500 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {rows.length === 0 && (
                <div className="py-4 text-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg dark:border-white/[0.04]">
                  Henüz malzeme eklenmedi
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 dark:border-white/[0.04] dark:bg-zinc-900/50">
          <button onClick={onClose} disabled={pending} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 dark:text-zinc-300 dark:hover:bg-zinc-800">
            İptal
          </button>
          <button onClick={handleSave} disabled={pending} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-700 disabled:opacity-50">
            {pending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </div>
    </div>
  );
}
