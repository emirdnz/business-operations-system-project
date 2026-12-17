"use client";

import { useState, useTransition } from "react";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import { Flame, Plus, X } from "lucide-react";
import { SCRAP_REASONS, scrapReason } from "@/lib/constants";
import { Badge } from "@/components/Badge";
import { useToast } from "@/components/ToastProvider";
import { recordScrapConsumption } from "./actions";

export type ScrapMovementRow = {
  id: string;
  materialName: string;
  quantity: number;
  unit: string;
  note: string | null;
  date: string;
};

export type ScrapMaterialOption = {
  id: string;
  label: string;
  unit: string;
  currentStock: number;
};

export default function ScrapConsumptionPanel({
  workOrderId,
  movements,
  materials,
}: {
  workOrderId: string;
  movements: ScrapMovementRow[];
  materials: ScrapMaterialOption[];
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  const selectedMaterial = materials.find((m) => m.id === materialId);
  const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("workOrderId", workOrderId);
    fd.set("materialId", materialId);
    fd.set("quantity", String(quantity || 0));
    fd.set("reason", reason);
    fd.set("note", note);
    startTransition(async () => {
      const res = await recordScrapConsumption(fd);
      if (res?.ok) {
        showToast("Fire kaydı oluşturuldu — stok düşüldü, maliyete işlendi.", "success");
        setOpen(false);
        setMaterialId("");
        setQuantity("");
        setReason("");
        setNote("");
      } else {
        showToast(res?.error ?? "Fire kaydı başarısız.", "error");
      }
    });
  }

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">
            <Flame className="h-5 w-5 text-orange-500" />
            Fire & Ekstra Hammadde
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Planlanan reçete dışı ekstra sarf — sebep kategorisiyle kaydedilir, stoktan düşer, maliyete yansır. Reçete (BOM) değişmez.
          </p>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} className="erp-btn-primary text-xs">
          {open ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {open ? "Vazgeç" : "Fire / Ekstra Sarf Gir"}
        </button>
      </div>

      {open && (
        <form onSubmit={submit} className="mb-4 grid grid-cols-1 gap-4 rounded-2xl border border-orange-200 bg-orange-50/60 p-4 dark:border-orange-500/25 dark:bg-orange-500/5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            Hammadde / Malzeme *
            <select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={`mt-1.5 ${inputCls}`} required>
              <option value="">— Seçin —</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            Miktar * {selectedMaterial ? `(${selectedMaterial.unit} · stok: ${selectedMaterial.currentStock})` : ""}
            <FormattedNumberInput
              maxVal={1000000}
              value={quantity || 0}
              onChange={(n: number) => setQuantity(n || "")}
              className={`mt-1.5 ${inputCls}`}
              placeholder="Örn: 12,5"
              required
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            Fire Sebebi *
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={`mt-1.5 ${inputCls}`} required>
              <option value="">— Seçin —</option>
              {SCRAP_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            Açıklama {reason === "DIGER" ? "*" : "(opsiyonel)"}
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={`mt-1.5 ${inputCls}`}
              placeholder="Serbest not…"
              required={reason === "DIGER"}
              maxLength={200}
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
              {pending ? "Kaydediliyor…" : "Fire Kaydını Oluştur"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card rounded-2xl">
        <table className="erp-table w-full min-w-[640px]">
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Malzeme</th>
              <th className="text-right">Miktar</th>
              <th>Sebep / Not</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => {
              const reasonMatch = SCRAP_REASONS.find((r) => m.note?.includes(r.label));
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap text-slate-500">{m.date}</td>
                  <td className="font-medium text-slate-700 dark:text-zinc-200">{m.materialName}</td>
                  <td className="whitespace-nowrap text-right font-semibold text-rose-600 dark:text-rose-400">
                    −{m.quantity.toLocaleString("tr-TR")} {m.unit}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {reasonMatch && <Badge className={scrapReason(reasonMatch.value).badge}>{reasonMatch.label}</Badge>}
                      <span className="text-xs text-slate-500 dark:text-zinc-400">{m.note}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {movements.length === 0 && (
              <tr>
                <td colSpan={4} className="!py-8 text-center text-sm text-slate-400">
                  Bu iş emrinde fire / ekstra sarf kaydı yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
