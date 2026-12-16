"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, Loader2, ArrowRight, AlertCircle, UserPlus } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { createInvoice } from "../actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import KurAlani from "@/components/KurAlani";
import { CURRENCIES } from "@/lib/constants";
import { buildCariPartyList, type QuotePartyType } from "@/lib/quote-party";
import { useFormDraft } from "@/hooks/useFormDraft";
import { draftBody } from "@/lib/form-draft-kinds";
import { FormDraftBanner, FormDraftHint } from "@/components/FormDraftBanner";

type PartyOption = {
  id: string;
  companyName: string;
  code: string | null;
  paymentTermDays: number;
};

export default function NewInvoiceForm({
  customers,
  suppliers,
}: {
  customers: PartyOption[];
  suppliers: PartyOption[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [empty] = useState(() => ({
    type: "SATIS",
    partyId: "",
    invoiceNo: "",
    issueDate: new Date().toISOString().split("T")[0],
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    currency: "TRY",
    taxRate: "20",
    notes: "",
  }));
  const [v, setV] = useState(empty);
  const set = (k: keyof typeof empty, val: string) => setV((p) => ({ ...p, [k]: val }));
  const { type, partyId } = v;

  const allParties = buildCariPartyList(
    customers.map((c) => ({ ...c, code: c.code ?? "" })),
    suppliers.map((s) => ({ ...s, code: s.code ?? "" })),
  );
  const filterTypes: QuotePartyType[] = type === "SATIS" ? ["MUSTERI"] : ["TEDARIKCI"];
  const scopedParties = allParties.filter((p) => filterTypes.includes(p.partyType));
  const partyEmpty = scopedParties.length === 0;
  const crmHref = type === "SATIS" ? "/modul/crm?tip=musteri" : "/modul/crm?tip=tedarikci";
  const partyLabel = type === "SATIS" ? "müşteri" : "tedarikçi";

  const partyName = allParties.find((p) => p.id === partyId)?.companyName ?? "";
  const draft = useFormDraft({
    kind: "fatura",
    page: true,
    open: true,
    setOpen: () => {},
    body: draftBody([v.invoiceNo.trim(), partyName].filter(Boolean).join(" · "), v, empty),
    onRestore: (d) => setV({ ...empty, ...(d.values as Partial<typeof empty>) }),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (partyEmpty || !partyId) {
      showToast(`Önce CRM'den ${partyLabel} ekleyin veya cari seçin.`, "error");
      return;
    }
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createInvoice(formData);
      if (res.ok) {
        draft.clear();
        showToast("Fatura taslağı başarıyla oluşturuldu.", "success");
        router.push(`/modul/fatura/${res.id}`);
      } else {
        showToast(res.error || "Fatura oluşturulamadı.", "error");
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="erp-glass flex flex-col gap-6 rounded-2xl p-6 md:p-8">
      <FormDraftBanner
        kind="fatura"
        info={draft.info}
        onDiscard={async () => {
          if (await draft.discard()) router.push("/modul/fatura");
        }}
      />
      {partyEmpty && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                Kayıtlı {partyLabel} bulunamadı
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
                Fatura kesebilmek için önce CRM modülünden {partyLabel} kartı oluşturmalısınız.
              </p>
            </div>
          </div>
          <Link
            href={crmHref}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            <UserPlus className="h-3.5 w-3.5" />
            CRM&apos;de {partyLabel === "müşteri" ? "Müşteri" : "Tedarikçi"} Ekle
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Fatura Türü</label>
          <select
            name="type"
            value={type}
            onChange={(e) => setV((p) => ({ ...p, type: e.target.value, partyId: "" }))}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100"
          >
            <option value="SATIS">Satış Faturası (Müşteriye)</option>
            <option value="ALIS">Alış Faturası (Tedarikçiden)</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Fatura No</label>
          <input
            required
            name="invoiceNo"
            value={v.invoiceNo}
            onChange={(e) => set("invoiceNo", e.target.value)}
            placeholder="Örn: INV-2026-001"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">
            Cari (Müşteri / Tedarikçi)
          </label>
          <SearchableCariSelect
            parties={allParties}
            filterPartyTypes={filterTypes}
            value={partyId}
            onChange={(id) => set("partyId", id)}
            formBinding="partyId"
            disabled={partyEmpty}
            placeholder={partyEmpty ? `Kayıtlı ${partyLabel} yok` : "Cari seçin..."}
            inputClassName="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100"
          />
          {!partyEmpty && (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-500">
              {scopedParties.length} {partyLabel} · firma adı veya kod ile arayın
            </p>
          )}
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Düzenlenme Tarihi</label>
          <input 
            required 
            type="date" 
            name="issueDate"
            value={v.issueDate}
            onChange={(e) => set("issueDate", e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100" 
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Vade (Son Ödeme) Tarihi</label>
          <input 
            required 
            type="date" 
            name="dueDate"
            value={v.dueDate}
            onChange={(e) => set("dueDate", e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100" 
          />
        </div>

        <div>
          <label htmlFor="fatura-para-birimi" className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Para Birimi</label>
          <select
            id="fatura-para-birimi"
            name="currency"
            value={v.currency}
            onChange={(e) => set("currency", e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="fatura-kdv" className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">KDV Oranı</label>
          <select
            id="fatura-kdv"
            name="taxRate"
            value={v.taxRate}
            onChange={(e) => set("taxRate", e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100"
          >
            <option value="20">%20</option>
            <option value="10">%10</option>
            <option value="1">%1</option>
            <option value="0">%0 (ihracat / istisna)</option>
          </select>
        </div>
        {v.currency !== "TRY" && (
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Kur (1 {v.currency} = TL)</label>
            <KurAlani
              currency={v.currency}
              yon={type === "SATIS" ? "alis" : "satis"}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-500">Bugünün kuru gelir; fatura başka günün ise o günün kurunu yazın.</p>
          </div>
        )}
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-zinc-300">Notlar</label>
        <textarea 
          name="notes" 
          value={v.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={3}
          placeholder="İsteğe bağlı fatura notları..."
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-[#1A1A1A] dark:text-zinc-100" 
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-4">
        <FormDraftHint warn={draft.warn} page />
        <button
          disabled={pending || partyEmpty}
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 font-semibold text-zinc-100 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
          Taslak Oluştur ve İlerle
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
