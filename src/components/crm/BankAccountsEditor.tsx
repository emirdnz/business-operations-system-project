"use client";

import { Plus, Trash2 } from "lucide-react";
import { ERP_FIELD } from "@/lib/ui-classes";
import { MAX_BANK_ACCOUNTS } from "@/lib/field-limits";
import { applyAutoFormat, applyIbanMask } from "@/lib/auto-format";
import { BANK_CURRENCIES, emptyBankAccount, type CariBankAccountRow } from "@/lib/cari-bank-accounts";

export default function BankAccountsEditor({
  accounts,
  onChange,
}: {
  accounts: CariBankAccountRow[];
  onChange: (next: CariBankAccountRow[]) => void;
}) {
  const inputCls = `${ERP_FIELD} dark:focus:border-zinc-500`;
  const full = accounts.length >= MAX_BANK_ACCOUNTS;

  const patch = (index: number, part: Partial<CariBankAccountRow>) =>
    onChange(accounts.map((a, i) => (i === index ? { ...a, ...part } : a)));

  return (
    <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-neutral-800 dark:bg-neutral-900/30 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Banka Hesapları (En Fazla {MAX_BANK_ACCOUNTS})
          <span className="ml-1.5 font-normal text-slate-400 dark:text-slate-500">
            {accounts.length}/{MAX_BANK_ACCOUNTS}
          </span>
        </span>
        <button
          type="button"
          disabled={full}
          title={full ? `En fazla ${MAX_BANK_ACCOUNTS} hesap eklenebilir.` : undefined}
          onClick={() => onChange([...accounts, emptyBankAccount()])}
          className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-blue-600 shadow-sm transition-colors hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-blue-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-blue-400 dark:hover:text-blue-300"
        >
          <Plus className="h-3.5 w-3.5" /> Hesap Ekle
        </button>
      </div>

      <div className="max-h-[400px] space-y-3 overflow-y-auto pr-1">
        {accounts.map((account, index) => (
          <div
            key={index}
            className="grid grid-cols-1 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-neutral-700 dark:bg-neutral-800/50 sm:grid-cols-[1fr_auto]"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.3fr_1.3fr_0.7fr_0.9fr]">
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Banka Adı
                <input
                  type="text"
                  value={account.bankName}
                  maxLength={60}
                  placeholder="Örn. ZİRAAT BANKASI"
                  onChange={(e) => {
                    applyAutoFormat(e, "UPPERCASE");
                    patch(index, { bankName: e.target.value });
                  }}
                  className={`mt-1.5 ${inputCls}`}
                />
              </label>
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Şube Adı
                <input
                  type="text"
                  value={account.branchName}
                  maxLength={60}
                  placeholder="Örn. KADIKÖY"
                  onChange={(e) => {
                    applyAutoFormat(e, "UPPERCASE");
                    patch(index, { branchName: e.target.value });
                  }}
                  className={`mt-1.5 ${inputCls}`}
                />
              </label>
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Şube Kodu
                <input
                  type="text"
                  value={account.branchCode}
                  maxLength={10}
                  onChange={(e) => {
                    patch(index, { branchCode: e.target.value.toUpperCase() });
                  }}
                  className={`mt-1.5 font-mono ${inputCls}`}
                />
              </label>
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Para Birimi
                <select
                  value={account.currency}
                  onChange={(e) => patch(index, { currency: e.target.value })}
                  className={`mt-1.5 ${inputCls}`}
                >
                  {BANK_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 sm:col-span-2">
                IBAN
                <input
                  type="text"
                  value={account.iban}
                  maxLength={42}
                  autoComplete="off"
                  placeholder="TR__ ____ ____ ____ ____ ____ __"
                  onChange={(e) => {
                    applyIbanMask(e);
                    patch(index, { iban: e.target.value });
                  }}
                  className={`mt-1.5 font-mono ${inputCls}`}
                />
              </label>
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 sm:col-span-2">
                SWIFT / BIC
                <input
                  type="text"
                  value={account.swiftCode}
                  maxLength={11}
                  autoComplete="off"
                  placeholder="Örn. TCZBTR2A"
                  onChange={(e) => patch(index, { swiftCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
                  className={`mt-1.5 font-mono ${inputCls}`}
                />
              </label>
            </div>
            {index > 0 ? (
              <button
                type="button"
                title="Hesabı kaldır"
                onClick={() => onChange(accounts.filter((_, i) => i !== index))}
                className="rounded-md border border-slate-200 bg-slate-50 p-2 text-red-500 shadow-sm transition-colors hover:text-red-600 dark:border-neutral-700 dark:bg-neutral-800 sm:mt-5"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : (
              <span className="hidden w-[38px] sm:block" aria-hidden />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
