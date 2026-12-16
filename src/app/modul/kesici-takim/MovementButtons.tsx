"use client";

import { useState, useTransition } from "react";
import { ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { useModalState } from "@/hooks/useModalState";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD, ERP_MUTED } from "@/lib/ui-classes";
import { recordMovement } from "./actions";

export default function MovementButtons({
  materialId,
  name,
  unit,
  currentStock,
}: {
  materialId: string;
  name: string;
  unit: string;
  currentStock: number;
}) {
  const { openModal, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [type, setType] = useState<"GIRIS" | "CIKIS">("CIKIS");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const isIn = type === "GIRIS";

  function start(next: "GIRIS" | "CIKIS") {
    setType(next);
    setError(null);
    openModal();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const qty = Number(String(form.get("quantity") ?? "").replace(",", "."));
    if (!(qty > 0)) {
      setError("Miktar 0'dan büyük olmalı.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await recordMovement(materialId, type, qty, String(form.get("note") ?? "").trim() || undefined);
      if (res?.ok) {
        showToast(isIn ? "Giriş kaydedildi." : "Çıkış kaydedildi.", "success");
        closeAfterSave();
      } else setError(res?.error ?? "Kaydedilemedi.");
    });
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => start("GIRIS")}
          title="Stok girişi"
          className="rounded p-1 text-emerald-600 transition hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
        >
          <ArrowDownCircle className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => start("CIKIS")}
          title="Tüketim (çıkış)"
          className="rounded p-1 text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
        >
          <ArrowUpCircle className="h-4 w-4" />
        </button>
      </div>

      <Modal {...modalProps} title={isIn ? "Stok girişi (alım)" : "Stok çıkışı (tüketim)"} maxWidth="max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4" {...formProps}>
          <p className={`text-sm ${ERP_MUTED}`}>
            {name} · stokta {currentStock.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} {unit}
          </p>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Miktar ({unit}) *
            <input name="quantity" inputMode="decimal" autoFocus required maxLength={12} className={`mt-1 ${ERP_FIELD}`} />
          </label>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Not
            <input name="note" maxLength={500} className={`mt-1 ${ERP_FIELD}`} />
          </label>
          {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => void requestClose()} className={ERP_BTN_SECONDARY}>
              Vazgeç
            </button>
            <button type="submit" disabled={pending} className={`${ERP_BTN_PRIMARY} disabled:opacity-60`}>
              {pending ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
