"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import { fmtMoney } from "@/lib/money";
import type { CariPartyOption } from "@/lib/quote-party";

export type AcikAlisFaturasi = {
  id: string;
  invoiceNo: string;
  supplierId: string;
  currency: string;
  kalan: number;
};

type Evrak = { id: string; method: string; amount: number; currency: string; serialNo: string | null };

export default function CiroModal({
  evrak,
  parties,
  faturalar,
  pending,
  onClose,
  onOnay,
}: {
  evrak: Evrak | null;
  parties: CariPartyOption[];
  faturalar: AcikAlisFaturasi[];
  pending: boolean;
  onClose: () => void;
  onOnay: (evrak: Evrak, supplierId: string, invoiceId: string) => void;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  if (!evrak) return null;

  const tutar = fmtMoney(evrak.amount, evrak.currency);
  const uygun = faturalar.filter(
    (f) => f.supplierId === supplierId && f.currency === evrak.currency && f.kalan >= evrak.amount - 0.005,
  );
  const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

  return (
    <Modal isOpen onClose={onClose} title={`${evrak.method === "SENET" ? "Senedi" : "Çeki"} Ciro Et`} maxWidth="max-w-lg">
      <div className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {evrak.serialNo ? `${evrak.serialNo} · ` : ""}
          <b>{tutar}</b> tedarikçi borcundan düşer, kasa ve banka değişmez.
        </p>
        <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
          Tedarikçi *
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              filterPartyTypes={["TEDARIKCI"]}
              value={supplierId}
              onChange={(id) => {
                setSupplierId(id);
                setInvoiceId("");
              }}
              formBinding="partyId"
              placeholder="Tedarikçi seçin..."
              inputClassName={inputCls}
            />
          </div>
        </div>
        {supplierId && (
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
            Hangi borca
            <select value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} className={`mt-1 ${inputCls}`}>
              <option value="">Cari hesaba (faturasız)</option>
              {uygun.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.invoiceNo} · kalan {fmtMoney(f.kalan, f.currency)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={pending || !supplierId}
            onClick={() => onOnay(evrak, supplierId, invoiceId)}
            className="erp-btn-primary disabled:opacity-60"
          >
            {pending ? "Kaydediliyor..." : "Ciro Et"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
