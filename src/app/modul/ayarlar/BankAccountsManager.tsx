"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Landmark, Plus, Pencil, Trash2, Star, Loader2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { formatIbanTR, applyAutoFormat } from "@/lib/auto-format";
import { bankNameUpper } from "@/lib/bank-text";
import { type CompanyBankAccountDto } from "@/lib/company-bank-accounts";
import {
  saveCompanyBankAccount,
  deleteCompanyBankAccount,
  setDefaultCompanyBankAccount,
} from "./bank-actions";

const formatIbanDisplay = (iban: string) => {
  const clean = iban.replace(/\s+/g, "").toUpperCase();
  const withTR = /^\d/.test(clean) ? "TR" + clean : clean;
  return withTR.replace(/(.{4})/g, "$1 ").trim();
};

const emptyForm = {
  bankName: "",
  branchName: "",
  accountName: "",
  iban: "TR",
  currency: "TRY",
  isDefault: false,
};

export default function BankAccountsManager({
  initialAccounts,
}: {
  initialAccounts: CompanyBankAccountDto[];
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [accounts, setAccounts] = useState(initialAccounts);

  useEffect(() => {
    setAccounts(initialAccounts);
  }, [initialAccounts]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = (account: CompanyBankAccountDto) => {
    setEditingId(account.id);
    setForm({
      bankName: account.bankName,
      branchName: account.branchName || "",
      accountName: account.accountName || "",
      iban: formatIbanDisplay(account.iban),
      currency: account.currency,
      isDefault: account.isDefault,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (editingId) fd.set("id", editingId);
    fd.set("bankName", form.bankName);
    fd.set("branchName", form.branchName);
    fd.set("accountName", form.accountName);
    fd.set("iban", form.iban);
    fd.set("currency", form.currency);
    if (form.isDefault) fd.set("isDefault", "true");

    startTransition(async () => {
      const res = await saveCompanyBankAccount(fd);
      if (res.ok) {
        showToast(editingId ? "Banka hesabı güncellendi." : "Banka hesabı eklendi.", "success");
        resetForm();
        router.refresh();
      } else {
        showToast(res.error || "Kayıt başarısız.", "error");
      }
    });
  };

  const handleDelete = async (id: string) => {
    if (!(await confirm({ title: "Banka hesabı silinsin mi?", message: "Hesap listeden kalkar; geçmiş hareketler durur.", confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      const res = await deleteCompanyBankAccount(id);
      if (res.ok) {
        setAccounts((prev) => prev.filter((a) => a.id !== id));
        showToast("Banka hesabı silindi.", "success");
      } else {
        showToast(res.error || "Silinemedi.", "error");
      }
    });
  };

  const handleSetDefault = (id: string) => {
    startTransition(async () => {
      const res = await setDefaultCompanyBankAccount(id);
      if (res.ok) {
        setAccounts((prev) =>
          prev.map((a) => ({ ...a, isDefault: a.id === id }))
        );
        showToast("Varsayılan hesap güncellendi.", "success");
      } else {
        showToast(res.error || "Güncellenemedi.", "error");
      }
    });
  };

  return (
    <section className="mt-10 erp-card rounded-2xl p-6 md:p-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">Banka Hesapları</h2>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Teklif, sipariş ve dışa aktarımlarda görünecek firma banka bilgileri.
            </p>
          </div>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Hesap Ekle
          </button>
        )}
      </div>

      {accounts.length === 0 && !showForm ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-zinc-700">
          <p className="text-sm text-slate-500 dark:text-zinc-400">Henüz banka hesabı tanımlanmamış.</p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="mt-3 text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            İlk hesabı ekle
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((account) => (
            <div
              key={account.id}
              className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-white/[0.06] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-slate-900 dark:text-zinc-100">{bankNameUpper(account.bankName)}</p>
                  {account.branchName && (
                    <span className="text-xs text-slate-500 dark:text-zinc-400">/ {bankNameUpper(account.branchName)}</span>
                  )}
                  {account.isDefault && (
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-700 dark:bg-sky-900/30 dark:text-sky-300">
                      Varsayılan
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {account.currency}
                  </span>
                </div>
                {account.accountName && (
                  <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">{account.accountName}</p>
                )}
                <p className="mt-1 font-mono text-sm text-slate-800 dark:text-zinc-200">
                  {formatIbanDisplay(account.iban)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {!account.isDefault && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => handleSetDefault(account.id)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    title="Varsayılan yap"
                  >
                    <Star className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => startEdit(account)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  title="Düzenle"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => handleDelete(account.id)}
                  className="rounded-lg border border-rose-200 p-2 text-rose-500 hover:bg-rose-50 dark:border-rose-900/40 dark:hover:bg-rose-950/30"
                  title="Sil"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-500/20 dark:bg-emerald-950/10">
          <h3 className="mb-4 text-sm font-bold text-slate-800 dark:text-zinc-200">
            {editingId ? "Hesabı Düzenle" : "Yeni Banka Hesabı"}
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">Banka Adı *</label>
              <input
                required
                maxLength={60}
                value={form.bankName}
                onChange={(e) => {
                  applyAutoFormat(e, "UPPERCASE");
                  const value = e.target.value;
                  setForm((f) => ({ ...f, bankName: value }));
                }}
                placeholder="Örn: ZİRAAT BANKASI"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">Şube</label>
              <input
                maxLength={50}
                value={form.branchName}
                onChange={(e) => {
                  applyAutoFormat(e, "UPPERCASE");
                  const value = e.target.value;
                  setForm((f) => ({ ...f, branchName: value }));
                }}
                placeholder="Örn: DUDULLU ŞUBESİ"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">Hesap Adı / Ünvan</label>
              <input
                maxLength={100}
                value={form.accountName}
                onChange={(e) => setForm((f) => ({ ...f, accountName: e.target.value }))}
                placeholder="Örn. ABC Makina Sanayi ve Ticaret Ltd. Şti."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">Para Birimi</label>
              <select
                value={form.currency}
                onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="TRY">TRY — Türk Lirası</option>
                <option value="USD">USD — Amerikan Doları</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — İngiliz Sterlini</option>
                <option value="CHF">CHF — İsviçre Frangı</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">IBAN *</label>
              <input
                required
                inputMode="numeric"
                maxLength={32}
                value={form.iban}
                onChange={(e) => setForm((f) => ({ ...f, iban: formatIbanTR(e.target.value) }))}
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                className="rounded border-slate-300"
              />
              Varsayılan hesap olarak işaretle
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 dark:border-zinc-700 dark:text-zinc-300"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-70"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? "Güncelle" : "Kaydet"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
