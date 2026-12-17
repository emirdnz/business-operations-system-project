"use client";

import { useState, useTransition } from "react";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import { MATERIAL_CATEGORY, MATERIAL_UNITS } from "@/lib/constants";
import { createMaterial } from "./actions";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import { useFormDraft } from "@/hooks/useFormDraft";
import { draftBody } from "@/lib/form-draft-kinds";
import { FormDraftBanner, FormDraftHint } from "@/components/FormDraftBanner";
import { type CariPartyOption, cariPartyKey } from "@/lib/quote-party";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import EslesmeListesi from "./components/EslesmeListesi";

type EslesmeSatiri = { partyId: string; partyType: "MUSTERI" | "TEDARIKCI" };

const EMPTY = {
  name: "",
  partyProductCode: "",
  category: "HAMMADDE",
  unit: "kg",
  rawMaterial: "",
  barLengthMm: "",
  netWeightGr: "",
  currentStock: "0",
  criticalLevel: "0",
  parts: [] as EslesmeSatiri[],
};

export default function NewMaterialForm({ parties = [] }: { parties?: CariPartyOption[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [v, setV] = useState(EMPTY);
  const set = <K extends keyof typeof EMPTY>(k: K, val: (typeof EMPTY)[K]) => setV((p) => ({ ...p, [k]: val }));
  const { category, partyProductCode, parts } = v;

  const [partPartyKey, setPartPartyKey] = useState("");

  const cariKodu = partyProductCode.trim();

  const secilebilirCariler = parties.filter(
    (c) => !parts.some((p) => p.partyId === c.id),
  );

  function addPart() {
    const cari = parties.find((c) => cariPartyKey(c.partyType, c.id) === partPartyKey);
    if (!cari || !cariKodu) return;
    set("parts", [...parts, { partyId: cari.id, partyType: cari.partyType }]);
    setPartPartyKey("");
  }

  function removePart(partyId: string) {
    set("parts", parts.filter((p) => p.partyId !== partyId));
  }

  function resetForm() {
    setV(EMPTY);
    setPartPartyKey("");
    setError(null);
  }

  const draft = useFormDraft({
    kind: "stok",
    open,
    setOpen,
    body: draftBody(v.name, v, EMPTY),
    onRestore: (d) => {
      setV({ ...EMPTY, ...(d.values as Partial<typeof EMPTY>) });
      setPartPartyKey("");
    },
  });

  const closeForm = () => {
    draft.close();
    setOpen(false);
    resetForm();
  };

  const discardDraft = async () => {
    if (await draft.discard()) {
      setOpen(false);
      resetForm();
    }
  };

  function handleSubmit(formData: FormData) {
    setError(null);
    const gonderilecek =
      category === "URUN" && cariKodu
        ? parts.map((p) => ({ ...p, customerPartCode: cariKodu }))
        : [];
    formData.set("customerParts", gonderilecek.length ? JSON.stringify(gonderilecek) : "");
    startTransition(async () => {
      const res = await createMaterial(formData);
      if (res?.ok) {
        draft.clear();
        setOpen(false);
        resetForm();
      }
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button
        onClick={() => {
          resetForm();
          draft.startNew();
          setOpen(true);
        }}
        className="erp-btn-primary"
      >
        <Plus className="h-4 w-4" />
        Yeni Malzeme
      </button>

      <Modal isOpen={open} onClose={closeForm} title="Yeni Malzeme">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormDraftBanner kind="stok" info={draft.info} onDiscard={() => void discardDraft()} />
        <label className="sm:col-span-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
          Stok kodu kayıtta otomatik atanır: <span className="font-mono font-medium text-slate-700 dark:text-zinc-200">ÖNEK-URN/HAM-####</span>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Malzeme Adı *
          <input name="name" required maxLength={100} value={v.name} onChange={(e) => set("name", e.target.value)} className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Müşteri/Tedarikçi&apos;nin Ürün Kodu Tanımlaması
          <input
            name="partyProductCode"
            value={partyProductCode}
            onChange={(e) => set("partyProductCode", e.target.value.toUpperCase())}
            placeholder="Örn: FL-001"
            maxLength={30}
            className={`mt-1 ${inputCls}`}
          />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Kategori
          <select 
            name="category" 
            value={category} 
            onChange={(e) => set("category", e.target.value)} 
            className={`mt-1 ${inputCls}`}
          >
            {MATERIAL_CATEGORY.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Birim
          <select name="unit" value={v.unit} onChange={(e) => set("unit", e.target.value)} className={`mt-1 ${inputCls}`}>
            {MATERIAL_UNITS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </label>

        {(category === "URUN" || category === "HAMMADDE") && (
          <label className="sm:col-span-2 text-xs font-medium text-slate-500">
            Hammadde Cinsi (Opsiyonel)
            <select name="rawMaterial" value={v.rawMaterial} onChange={(e) => set("rawMaterial", e.target.value)} className={`mt-1 ${inputCls}`}>
              <option value="">Seçilmedi</option>
              {MATERIAL_TYPES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </label>
        )}

        {(category === "HAMMADDE" || category === "YARI_MAMUL") && (
          <label className="sm:col-span-2 text-xs font-medium text-slate-500">
            Çubuk Boyu (mm) — Opsiyonel
            <FormattedNumberInput maxVal={20000} placeholder="Örn: 3.000" value={Number(v.barLengthMm) || 0} onChange={(n: number) => set("barLengthMm", n ? String(n) : "")} className={`mt-1 ${inputCls}`} />
            <input type="hidden" name="barLengthMm" value={v.barLengthMm} />
            <span className="mt-1 block text-[10px] text-slate-400">
              Tedarikçiden gelen tek çubuğun boyu. MRP&apos;de &quot;kaç boy gerekiyor&quot;
              hesabında kullanılır. Boş bırakılırsa Maliyet Ayarları&apos;ndaki varsayılan
              boy uygulanır.
            </span>
          </label>
        )}

        {(category === "URUN" || category === "YARI_MAMUL") && (
          <label className="sm:col-span-2 text-xs font-medium text-slate-500">
            İşlenmiş Net Ağırlık (gr) — Opsiyonel
            <FormattedNumberInput maxVal={100000} placeholder="Örn: 42,5" value={Number(v.netWeightGr) || 0} onChange={(n: number) => set("netWeightGr", n ? String(n) : "")} className={`mt-1 ${inputCls}`} />
            <input type="hidden" name="netWeightGr" value={v.netWeightGr} />
            <span className="mt-1 block text-[10px] text-slate-400">
              Bitmiş parçanın ağırlığı (teknik resimden ya da üretimde tartarak). Teklifte bu ürün
              seçilince net ağırlık buradan dolar; pirinçte talaş iadesi bununla hesaplanır.
            </span>
          </label>
        )}

        {category === "URUN" && (
          <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
            <h4 className="mb-1 text-xs font-semibold text-slate-700 dark:text-zinc-200">
              Ürünün Cari Eşleştirmeleri
            </h4>
            <p className="mb-3 text-[10px] text-slate-400">
              Yukarıda girdiğiniz ürün kodu hangi müşteri/tedarikçiye aitse buradan
              seçin. Kayıt sonrası düzenleme ekranından da yönetebilirsiniz.
            </p>

            {parts.length > 0 && (
              <EslesmeListesi
                satirlar={parts.map((p) => ({
                  id: p.partyId,
                  tur: p.partyType,
                  ad: parties.find((c) => c.id === p.partyId)?.companyName ?? "—",
                  kod: cariKodu,
                }))}
                onSil={(satir) => removePart(satir.id)}
                silBasligi="Kaldır"
              />
            )}

            <div className="flex items-end gap-2">
              <SearchableCariSelect
                parties={secilebilirCariler}
                value={partPartyKey}
                onChange={(v) => setPartPartyKey(v)}
                formBinding="none"
                placeholder="Cari seçin…"
                className="flex-1"
              />
              <button
                type="button"
                onClick={addPart}
                disabled={!partPartyKey || !cariKodu}
                className="flex h-[38px] shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-sky-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Ekle
              </button>
            </div>
            {parties.length === 0 ? (
              <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">
                Kayıtlı cari yok — önce CRM&apos;den müşteri veya tedarikçi ekleyin.
              </p>
            ) : !cariKodu ? (
              <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">
                Eşleştirme için önce yukarıdaki &quot;Müşteri/Tedarikçi&apos;nin Ürün Kodu
                Tanımlaması&quot; alanını doldurun.
              </p>
            ) : null}
          </div>
        )}

        <label className="text-xs font-medium text-slate-500">
          Başlangıç Stok
          <FormattedNumberInput maxVal={1000000} placeholder="0" value={Number(v.currentStock) || 0} onChange={(n: number) => set("currentStock", n ? String(n) : "")} className={`mt-1 ${inputCls}`} />
            <input type="hidden" name="currentStock" value={v.currentStock} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Kritik Seviye
          <FormattedNumberInput maxVal={1000000} placeholder="0" value={Number(v.criticalLevel) || 0} onChange={(n: number) => set("criticalLevel", n ? String(n) : "")} className={`mt-1 ${inputCls}`} />
            <input type="hidden" name="criticalLevel" value={v.criticalLevel} />
        </label>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}
        <div className="sm:col-span-2 flex items-center justify-end gap-2">
          <FormDraftHint warn={draft.warn} />
          <button type="button" onClick={closeForm} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Vazgeç</button>
          <button type="submit" disabled={pending} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60">
            {pending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </form>
    
          );
        })()}
      </Modal>
    </>
  );
}