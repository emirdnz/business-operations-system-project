"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import { FormHint, FieldHint } from "@/components/FormHint";
import Modal from "@/components/Modal";
import { FIN_DIRECTION, FIN_METHOD, CURRENCIES } from "@/lib/constants";
import { createFinancialMovement } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";
import { clampNumberInput } from "@/lib/auto-format";

export default function NewMovementForm({ parties, bankAccounts = [] }: { parties: CariPartyOption[]; bankAccounts?: any[] }) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [direction, setDirection] = useState("GELIR");
  const [method, setMethod] = useState("VADELI");
  const [partyValue, setPartyValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createFinancialMovement(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button
        onClick={openModal}
        className="erp-btn-primary"
      >
        <Plus className="h-4 w-4" />
        Yeni Hareket
      </button>

      <Modal {...modalProps} title="Yeni Finansal Hareket">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <FormHint tone="warning" className="sm:col-span-2">
          <span className="font-semibold">Fatura tahsilatı bu ekrandan girilmez.</span>{" "}
          İlgili faturayı açıp <span className="font-semibold">Ödemeler</span> bölümünden girin —
          böylece tahsilat faturaya bağlanır ve aynı para iki kez sayılmaz.
          <br />
          Bu ekran faturası olmayan hareketler içindir: kira, elektrik, hurda geliri gibi.
        </FormHint>

        <label className="text-xs font-medium text-slate-500">
          Yön
          <select name="direction" value={direction} onChange={(e) => setDirection(e.target.value)} className={`mt-1 ${inputCls}`}>
            {FIN_DIRECTION.map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Yöntem
          <select name="method" value={method} onChange={(e) => setMethod(e.target.value)} className={`mt-1 ${inputCls}`}>
            {FIN_METHOD.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </label>

        {method === "BANKA" && bankAccounts.length > 0 && (
          <label className="sm:col-span-2 text-xs font-medium text-slate-500">
            Banka Hesabı
            <select name="bankAccountId" className={`mt-1 ${inputCls}`} required>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankName} {b.branchName ? `(${b.branchName})` : ""} - {b.currency}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="text-xs font-medium text-slate-500">
          Tutar *
          <MoneyInput name="amount" required className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Para Birimi
          <select name="currency" defaultValue="TRY" className={`mt-1 ${inputCls}`}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>

        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Cari (Müşteri / Tedarikçi)
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              value={partyValue}
              onChange={(v) => setPartyValue(v)}
              formBinding="legacy-tr"
              allowEmpty
              emptyLabel="— Cari Yok —"
              inputClassName={inputCls}
            />
          </div>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Kategori
          <input name="category" placeholder="örn. Elektrik, Kira, Hurda Geliri" maxLength={50} className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          İşlem Tarihi
          <input name="date" type="date" className={`mt-1 ${inputCls}`} />
        </label>

        {method === "VADELI" && (
          <>
            <label className="text-xs font-medium text-slate-500">
              Vade Tarihi
              <input name="dueDate" type="date" className={`mt-1 ${inputCls}`} />
              <FieldHint>Boş bırakılırsa müşteri vadesinden hesaplanır</FieldHint>
            </label>
            <label className="flex items-center gap-2 self-end text-xs font-medium text-slate-500">
              <input name="settled" type="checkbox" className="h-4 w-4 rounded border-slate-300" />
              {direction === "GELIR" ? "Tahsil edildi" : "Ödendi"}
            </label>
          </>
        )}

        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Açıklama
          <input name="description" maxLength={300} className={`mt-1 ${inputCls}`} />
        </label>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" onClick={() => void requestClose()} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Vazgeç</button>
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