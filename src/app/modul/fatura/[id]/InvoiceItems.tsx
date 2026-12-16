"use client";

import MoneyInput from "@/components/MoneyInput";
import { useTransition } from "react";
import { Trash2, Ship } from "lucide-react";
import { fmtMoney, moneyNum } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { addInvoiceItem, removeInvoiceItem } from "../actions";
import { EXPENSE_FIELDS } from "@/lib/export-expenses";

export default function InvoiceItems({
  invoiceId,
  currency,
  items,
  editable = true,
}: {
  invoiceId: string;
  currency: string;
  editable?: boolean;
   
  items: any[];
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  function handleAdd(formData: FormData) {
    formData.set("invoiceId", invoiceId);
    startTransition(async () => {
      const res = await addInvoiceItem(formData);
      if (res?.ok) {
        showToast("Kalem eklendi.", "success");
        (document.getElementById("add-item-form") as HTMLFormElement)?.reset();
      } else {
        showToast(res?.error ?? "Eklenemedi.", "error");
      }
    });
  }

  async function handleRemove(itemId: string) {
    if (!(await confirm({ title: "Kalem silinsin mi?", message: "Fatura toplamı yeniden hesaplanır.", confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      const res = await removeInvoiceItem(itemId, invoiceId);
      if (res?.ok) showToast("Kalem silindi.", "success");
      else showToast(res?.error ?? "Silinemedi.", "error");
    });
  }

  const inputCls =
    "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-emerald-400 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] text-[var(--color-text)]";

  const expenseTotal = items
    .filter((it) => it.expenseType)
    .reduce((s, it) => s + moneyNum(it.amount), 0);
  const goodsTotal = items
    .filter((it) => !it.expenseType)
    .reduce((s, it) => s + moneyNum(it.amount), 0);

  return (
    <div className="erp-card rounded-xl">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-[var(--color-panel-border)]">
        <h2 className="font-semibold text-slate-800 dark:text-[var(--color-heading)]">Fatura Kalemleri</h2>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium">Açıklama</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium text-right">Miktar</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium text-right">Birim Fiyat</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5 font-medium text-right">Tutar</th>
              <th className="whitespace-nowrap px-3 py-3 first:pl-5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-panel-border)]">
            {items.map((it) => (
              <tr
                key={it.id}
                className={`group ${it.expenseType ? "bg-sky-50/60 dark:bg-sky-500/[0.07]" : ""}`}
              >
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-[var(--color-text)]">
                  {it.expenseType ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Ship className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span>{it.description}</span>
                      <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                        masraf
                      </span>
                    </span>
                  ) : (
                    it.description
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-right text-[var(--color-text)]">
                  {it.quantity} {it.unit}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-right text-[var(--color-text)]">
                  {fmtMoney(moneyNum(it.unitPrice), currency)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-right font-medium text-[var(--color-text)]">
                  {fmtMoney(moneyNum(it.amount), currency)}
                </td>
                <td className="whitespace-nowrap px-3 py-3 first:pl-5 text-right">
                  {editable && (
                    <button
                      type="button"
                      onClick={() => handleRemove(it.id)}
                      disabled={pending}
                      className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                  Kalem bulunmuyor.
                </td>
              </tr>
            )}
          </tbody>
          {expenseTotal > 0 && (
            <tfoot className="border-t-2 border-slate-200 bg-slate-50/70 text-xs dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]/40">
              <tr className="text-slate-500 dark:text-zinc-400">
                <td className="px-5 py-2" colSpan={3}>Mal / hizmet kalemleri</td>
                <td className="px-5 py-2 text-right font-medium tabular-nums">{fmtMoney(goodsTotal, currency)}</td>
                <td />
              </tr>
              <tr className="text-sky-700 dark:text-sky-400">
                <td className="px-5 py-2" colSpan={3}>İhracat masrafı</td>
                <td className="px-5 py-2 text-right font-medium tabular-nums">{fmtMoney(expenseTotal, currency)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {!editable && (
        <p className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]/50">
          Kesilmiş faturanın kalemleri değişmez. Düzeltme için faturayı iptal edip yenisini kesin ya da iade/fark faturası düzenleyin.
        </p>
      )}
      {editable && (
      <form id="add-item-form" action={handleAdd} className="border-t border-slate-200 bg-slate-50 p-4 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]/50">
        <h3 className="mb-3 text-xs font-semibold uppercase text-slate-500">Yeni Kalem Ekle</h3>
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex-1 min-w-[200px]">
            <input name="description" required placeholder="İş Tanımı (Örn: M8 Cıvata)" className={inputCls} />
          </div>
          <div className="w-24">
            <input name="quantity" type="number" required min="0.01" step="any" placeholder="Adet" className={inputCls} />
          </div>
          <div className="w-24">
            <input name="unit" defaultValue="adet" placeholder="Birim" className={inputCls} />
          </div>
          <div className="w-28">
            <MoneyInput name="unitPrice" required placeholder="Birim Fiyat" className={inputCls} />
          </div>
          <div className="w-40">
            <select name="expenseType" defaultValue="" className={inputCls} title="Kalem tipi">
              <option value="">Mal / hizmet</option>
              {EXPENSE_FIELDS.map((f) => (
                <option key={f.type} value={f.type}>{f.label}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-medium text-zinc-100 hover:bg-emerald-700 disabled:opacity-60"
          >
            Ekle
          </button>
        </div>
      </form>
      )}
    </div>
  );
}
