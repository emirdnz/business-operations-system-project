"use client";

import { useState, useTransition } from "react";
import { Info, Plus } from "lucide-react";
import { addCustomerPart, deleteCustomerPart } from "../actions";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import type { EslesmeSatiri } from "@/lib/stok-liste";
import { type CariPartyOption, cariPartyKey } from "@/lib/quote-party";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import EslesmeListesi from "./EslesmeListesi";

export default function CustomerPartManager({
  material,
  parts,
  onChanged,
  parties = [],
  instantSaveNote = false,
}: {
  material: any;
  parts: EslesmeSatiri[] | null;
  onChanged?: () => void;
  parties?: CariPartyOption[];
  instantSaveNote?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [partyKey, setPartyKey] = useState("");

  const eslesenIdler = new Set((parts ?? []).map((p) => p.cariId));
  const secilebilirCariler = parties.filter((c) => !eslesenIdler.has(c.id));
  const secilenCari = parties.find((c) => cariPartyKey(c.partyType, c.id) === partyKey);

  const cariKodu = String(material.partyProductCode ?? "").trim();

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cari = secilenCari;
    if (!cari || !cariKodu) {
      showToast("Lütfen cari seçin ve ürün kodu tanımlamasını doldurun.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("materialId", material.id);
    formData.append("partyId", cari.id);
    formData.append("partyType", cari.partyType);
    formData.append("customerPartCode", cariKodu);

    startTransition(async () => {
      const res = await addCustomerPart(formData);
      if (res?.ok) {
        showToast("Ürün cariye eşleştirildi.", "success");
        setPartyKey("");
        onChanged?.();
      } else {
        showToast(res?.error ?? "Bir hata oluştu", "error");
      }
    });
  };

  const handleDelete = async (cp: EslesmeSatiri) => {
    const cariAdi = cp.ad || "Bu cari";
    const ok = await confirm({
      title: "Eşleştirme silinsin mi?",
      message: `${cariAdi} ile ${cp.kod} eşleştirmesi kaldırılacak. Malzeme ve cari kaydı silinmez.`,
      confirmLabel: "Sil",
      tone: "danger",
    });
    if (!ok) return;

    startTransition(async () => {
      const res = await deleteCustomerPart(cp.id);
      if (res?.ok) {
        showToast("Eşleştirme silindi.", "success");
        onChanged?.();
      } else {
        showToast(res?.error ?? "Bir hata oluştu", "error");
      }
    });
  };

  return (
    <div className="mt-6 border-t border-slate-200 dark:border-white/10 pt-4">
      <h3 className={`text-sm font-semibold text-slate-800 dark:text-zinc-100 ${instantSaveNote ? "mb-1" : "mb-3"}`}>
        Ürünün Cari Eşleştirmeleri
      </h3>
      {instantSaveNote && (
        <p className="mb-3 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
          <Info className="h-3.5 w-3.5 shrink-0 text-sky-500" />
          Eklediğiniz ya da sildiğiniz eşleştirme anında kaydedilir.
        </p>
      )}
      
      {parts === null ? (
        <p className="text-sm text-slate-500 dark:text-zinc-400 mb-4">Yükleniyor…</p>
      ) : parts.length > 0 ? (
        <EslesmeListesi satirlar={parts} onSil={(cp) => handleDelete(cp as EslesmeSatiri)} silmeKapali={pending} />
      ) : (
        <p className="text-sm text-slate-500 dark:text-zinc-400 mb-4">Henüz eşleştirme bulunmuyor.</p>
      )}

      <div className="bg-slate-50 dark:bg-zinc-900/30 p-3 rounded-lg border border-slate-200 dark:border-white/10">
        <h4 className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-2">
          Yeni Eşleştirme Ekle
          {cariKodu && (
            <span className="ml-1 font-mono text-sky-600 dark:text-sky-400">({cariKodu})</span>
          )}
        </h4>
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <SearchableCariSelect
              parties={secilebilirCariler}
              value={partyKey}
              onChange={(v) => setPartyKey(v)}
              formBinding="none"
              placeholder="Cari Seçin..."
            />
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={pending || !secilenCari || !cariKodu}
            className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-sky-700 disabled:opacity-50 flex items-center gap-1 h-[38px]"
          >
            <Plus className="w-4 h-4" />
            Ekle
          </button>
        </div>
        {!cariKodu && (
          <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">
            Eşleştirme için önce yukarıdaki &quot;Müşteri/Tedarikçi&apos;nin Ürün Kodu
            Tanımlaması&quot; alanını doldurup kaydedin.
          </p>
        )}
      </div>
    </div>
  );
}
