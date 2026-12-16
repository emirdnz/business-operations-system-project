"use client";

import MoneyInput from "@/components/MoneyInput";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Trash2, Landmark } from "lucide-react";
import { fmtMoney, moneyNum } from "@/lib/money";
import { finMethod } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { FieldHint } from "@/components/FormHint";
import KurAlani from "@/components/KurAlani";
import { addInvoicePayment, removeInvoicePayment } from "../actions";

type BankAccount = { id: string; bankName: string; branchName: string | null; currency: string };
type Payment = {
  id: string;
  date: Date | string;
  method: string;
  note: string | null;
  amount: number;
  bankAccount?: { bankName: string; branchName: string | null } | null;
};

export default function InvoicePayments({
  invoiceId,
  currency,
  payments,
  bankAccounts,
  satis = true,
}: {
  invoiceId: string;
  currency: string;
  payments: Payment[];
  bankAccounts: BankAccount[];
  satis?: boolean;
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const [method, setMethod] = useState("NAKIT");

  const needsBank = method === "BANKA" || method === "KART";

  function handleAdd(formData: FormData) {
    formData.set("invoiceId", invoiceId);
    if (needsBank && !formData.get("bankAccountId")) {
      showToast("Banka / kart ödemelerinde hesap seçimi zorunludur.", "error");
      return;
    }
    startTransition(async () => {
      const res = await addInvoicePayment(formData);
      if (res?.ok) {
        showToast("Ödeme eklendi.", "success");
        if (res.muhasebeUyarisi) showToast(`Muhasebe fişi kesilemedi: ${res.muhasebeUyarisi}`, "error");
        const form = document.getElementById("add-payment-form") as HTMLFormElement | null;
        form?.reset();
        setMethod("NAKIT");
      } else {
        showToast(res?.error ?? "Eklenemedi.", "error");
      }
    });
  }

  async function handleRemove(paymentId: string) {
    if (!(await confirm({ title: "Ödeme silinsin mi?", message: "Kasa/banka hareketi ve muhasebe fişi geri alınır.", confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      const res = await removeInvoicePayment(paymentId, invoiceId);
      if (res?.ok) showToast("Ödeme silindi.", "success");
      else showToast(res?.error ?? "Silinemedi.", "error");
    });
  }

  const inputCls =
    "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-emerald-400 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] text-[var(--color-text)]";

  const trValidity = {
    onInvalid: (e: React.SyntheticEvent<HTMLElement>) =>
      (e.currentTarget as HTMLInputElement).setCustomValidity("Lütfen bu alanı doldurun."),
    onInput: (e: React.SyntheticEvent<HTMLElement>) =>
      (e.currentTarget as HTMLInputElement).setCustomValidity(""),
  };

  const noBankAccount = needsBank && bankAccounts.length === 0;

  return (
    <div className="erp-card rounded-xl mt-6">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-[var(--color-panel-border)]">
        <h2 className="font-semibold text-slate-800 dark:text-[var(--color-heading)]">Ödemeler (Tahsilat/Tediye)</h2>
        <FieldHint>
          Her ödeme kasa/banka hareketi ile eşleştirilir ve fatura ödeme durumu buradan otomatik hesaplanır.
        </FieldHint>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium">Tarih</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium">Yöntem</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium">Hesap</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium">Not</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium text-right">Tutar</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-panel-border)]">
            {payments.map((p) => (
              <tr key={p.id} className="group">
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-[var(--color-text)]">
                  {new Date(p.date).toLocaleDateString("tr-TR")}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-[var(--color-text)]">{finMethod(p.method).label}</td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-slate-500">
                  {p.bankAccount
                    ? `${p.bankAccount.bankName}${p.bankAccount.branchName ? ` · ${p.bankAccount.branchName}` : ""}`
                    : p.method.startsWith("CIRO_")
                      ? "Ciro"
                      : p.method === "CEK" || p.method === "SENET"
                        ? "Portföy"
                        : "Kasa"}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-slate-500">{p.note ?? "—"}</td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                  {fmtMoney(moneyNum(p.amount), currency)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-right">
                  <button
                    type="button"
                    onClick={() => handleRemove(p.id)}
                    disabled={pending}
                    className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                  Henüz ödeme kaydı yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form id="add-payment-form" action={handleAdd} className="border-t border-slate-200 bg-slate-50 p-4 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]/50">
        <h3 className="mb-3 text-xs font-semibold uppercase text-slate-500">Yeni Ödeme Ekle</h3>
        {noBankAccount && (
          <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs dark:border-orange-500/30 dark:bg-orange-500/10">
            <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
            <p className="text-orange-800 dark:text-orange-300">
              <b>Banka hesabı tanımlı değil.</b> Banka / kart tahsilatı kaydetmek için önce{" "}
              <Link href="/modul/ayarlar" className="font-semibold underline underline-offset-2 hover:text-orange-950 dark:hover:text-orange-200">
                Ayarlar → Banka Hesapları
              </Link>{" "}
              bölümünden hesap ekleyin.
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-start gap-3">
          <div className="w-36">
            <MoneyInput name="amount" required placeholder="Tutar" className={inputCls} />
          </div>
          <div className="w-40">
            <select
              name="method"
              required
              className={inputCls}
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="NAKIT">Nakit (Kasa)</option>
              <option value="BANKA">Banka / Havale</option>
              <option value="KART">Kredi Kartı</option>
              <option value="CEK">Çek</option>
              <option value="SENET">Senet</option>
            </select>
          </div>
          <div className="w-52">
            <select
              name="bankAccountId"
              className={inputCls}
              required={needsBank}
              defaultValue=""
              {...trValidity}
            >
              <option value="">{needsBank ? "Banka hesabı seçin *" : "Kasa (hesap yok)"}</option>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankName}
                  {b.branchName ? ` · ${b.branchName}` : ""} ({b.currency})
                </option>
              ))}
            </select>
          </div>
          {currency !== "TRY" && (
            <div className="w-44">
              <KurAlani currency={currency} yon={satis ? "alis" : "satis"} className={inputCls} />
            </div>
          )}
          <div className="flex-1 min-w-[180px]">
            <input name="note" placeholder="Ödeme notu (isteğe bağlı)" className={inputCls} />
          </div>
          
          {(method === "CEK" || method === "SENET") && (
            <>
              <div className="w-40">
                <input name="serialNo" placeholder="Seri No" className={inputCls} />
              </div>
              <div className="w-40">
                <input name="dueDate" type="date" required className={inputCls} {...trValidity} />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-medium text-zinc-100 hover:bg-emerald-700 disabled:opacity-60"
          >
            Ekle
          </button>
        </div>
      </form>
    </div>
  );
}
