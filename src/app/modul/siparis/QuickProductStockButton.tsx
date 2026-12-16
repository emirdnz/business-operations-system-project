"use client";

import { useState, useTransition } from "react";
import { PackagePlus } from "lucide-react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { createQuickProductStock } from "./actions";

export type ProductStockOption = {
  id: string;
  label: string;
  code?: string;
  partyProductCode?: string;
  name?: string;
  unit?: string;
  currentStock?: number;
  rawMaterial?: string | null;
};

export default function QuickProductStockButton({
  defaultName = "",
  defaultProductCode = "",
  defaultPartyProductCode = "",
  onCreated,
}: {
  defaultName?: string;
  defaultProductCode?: string;
  defaultPartyProductCode?: string;
  onCreated: (stock: ProductStockOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  const inputCls =
    "erp-field w-full rounded-lg px-3 py-2.5 text-sm outline-none transition";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 transition hover:text-sky-700 dark:text-sky-400"
      >
        <PackagePlus className="h-3.5 w-3.5" />
        Yeni mamul kartı
      </button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Yeni Mamul Stok Kartı" maxWidth="max-w-md">
        <p className="mb-4 text-sm text-slate-500">
          Kategori <strong>Ürün</strong> olarak açılır, başlangıç stoğu <strong>0</strong>dır. Kalite onayı sonrası
          stok otomatik artar.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(async () => {
              const res = await createQuickProductStock(fd);
              if (res.ok && res.id && res.label) {
                showToast(`${res.code} mamul kartı oluşturuldu`, "success");
                onCreated({ id: res.id, label: res.label, code: res.code, partyProductCode: fd.get("partyProductCode")?.toString() || "", name: fd.get("name")?.toString() || "" });
                setOpen(false);
              } else {
                showToast(res.error ?? "Oluşturulamadı", "error");
              }
            });
          }}
          className="space-y-4"
        >
          <label className="block text-xs font-medium text-slate-500">
            Mamul adı *
            <input
              name="name"
              required
              defaultValue={defaultName}
              placeholder="Örn. Özel flanş parçası"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Ürün / çizim kodu (opsiyonel)
            <input
              name="productCode"
              defaultValue={defaultProductCode}
              placeholder="Örn. FL-001"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Carinin Ürün Kodu Tanımlaması (opsiyonel)
            <input
              name="partyProductCode"
              defaultValue={defaultPartyProductCode}
              placeholder="Örn. CUST-123"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Birim
            <select name="unit" defaultValue="adet" className={`mt-1 ${inputCls}`}>
              <option value="adet">adet</option>
              <option value="kg">kg</option>
              <option value="metre">metre</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--color-panel-border)] pt-4">
            <button type="button" onClick={() => setOpen(false)} className="erp-btn-secondary" disabled={pending}>
              Vazgeç
            </button>
            <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-50">
              {pending ? "Oluşturuluyor..." : "Oluştur ve Bağla"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
