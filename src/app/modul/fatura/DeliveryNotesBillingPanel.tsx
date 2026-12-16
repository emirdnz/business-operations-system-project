"use client";

import { useMemo, useState, useTransition } from "react";
import { Receipt, X, Ship } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { createInvoiceFromDeliveryNotes } from "./actions";
import { sumExpenses, type ExpenseAmounts } from "@/lib/export-expenses";
import KurAlani from "@/components/KurAlani";

const fmtTl = (n: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(n);

export type BillableDeliveryNote = {
  id: string;
  deliveryNo: string;
  orderNo: string;
  partyName: string;
  partyKey: string;
  deliveredAt: string;
  qtyTotal: number;
  itemCount: number;
  paymentTermDays: number;
  currency: string;
  partyType: string;
  orderTotalQty: number;
  orderDeliveredQty: number;
  orderFullyDelivered: boolean;
  expenses: ExpenseAmounts;
};

export default function DeliveryNotesBillingPanel({
  notes,
}: {
  notes: BillableDeliveryNote[];
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  const selectedNotes = useMemo(
    () => notes.filter((n) => selected.has(n.id)),
    [notes, selected],
  );

  const partyKey = selectedNotes[0]?.partyKey ?? null;

  const selectedExpenseTotal = useMemo(
    () => selectedNotes.reduce((s, n) => s + sumExpenses(n.expenses), 0),
    [selectedNotes],
  );

  const partialOrders = useMemo(() => {
    const seen = new Map<string, BillableDeliveryNote>();
    for (const n of selectedNotes) {
      if (!n.orderFullyDelivered && !seen.has(n.orderNo)) seen.set(n.orderNo, n);
    }
    return [...seen.values()];
  }, [selectedNotes]);

  function toggle(id: string, notePartyKey: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      if (next.size > 0 && partyKey && notePartyKey !== partyKey) {
        showToast("Konsolide fatura için aynı carinin irsaliyelerini seçin.", "error");
        return prev;
      }
      next.add(id);
      return next;
    });
  }

  function openInvoiceModal() {
    if (selected.size === 0) {
      showToast("En az bir irsaliye seçin.", "error");
      return;
    }
    setOpen(true);
  }

  if (notes.length === 0) return null;

  const inputCls =
    "erp-field w-full rounded-md px-3 py-2 text-sm outline-none transition";

  return (
    <>
      <div className="mb-8 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/40 shadow-sm dark:border-emerald-900/50 dark:bg-emerald-900/10">
        <div className="flex flex-col gap-3 border-b border-emerald-200 bg-emerald-100/50 px-4 py-3 dark:border-emerald-900/50 dark:bg-emerald-900/20 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-emerald-900 dark:text-emerald-400">
              Faturalandırılacak Teslimatlar
            </h2>
            <p className="text-xs text-emerald-700/80 dark:text-emerald-500">
              Sevk edilmiş, henüz faturalandırılmamış irsaliyeler · aynı cari için konsolide fatura
            </p>
          </div>
          <button
            type="button"
            onClick={openInvoiceModal}
            disabled={selected.size === 0}
            className="erp-btn-primary text-xs disabled:opacity-50"
          >
            <Receipt className="h-3.5 w-3.5" />
            Fatura Kes ({selected.size})
          </button>
        </div>
        <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
          <thead className="border-b border-emerald-100 text-xs uppercase tracking-wide text-emerald-600/70 dark:border-emerald-900/50 dark:text-emerald-400">
            <tr>
              <th className="whitespace-nowrap w-10 px-4 py-3" />
              <th className="whitespace-nowrap px-4 py-3 font-medium">İrsaliye No</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Sipariş</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Cari</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Teslim Tarihi</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Miktar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-100 dark:divide-emerald-900/50">
            {notes.map((n) => (
              <tr
                key={n.id}
                className="transition hover:bg-white/50 dark:hover:bg-emerald-900/20"
              >
                <td className="whitespace-nowrap px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selected.has(n.id)}
                    onChange={() => toggle(n.id, n.partyKey)}
                    className="h-4 w-4 rounded border-emerald-300 text-emerald-600"
                  />
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-emerald-900 dark:text-emerald-300">
                  {n.deliveryNo}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-emerald-800 dark:text-emerald-200">
                  {n.orderNo}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-emerald-800 dark:text-emerald-200">{n.partyName}</td>
                <td className="whitespace-nowrap px-4 py-3 text-emerald-700 dark:text-emerald-300">{n.deliveredAt}</td>
                <td className="whitespace-nowrap px-4 py-3 text-emerald-700 dark:text-emerald-300">
                  {n.qtyTotal} adet · {n.itemCount} kalem
                  {sumExpenses(n.expenses) > 0 && (
                    <span
                      className="ml-2 inline-flex items-center gap-1 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-400"
                      title="Bu sevkiyatın ihracat masrafı faturaya masraf kalemi olarak eklenecek"
                    >
                      <Ship className="h-2.5 w-2.5" />
                      {fmtTl(sumExpenses(n.expenses))}
                    </span>
                  )}
                  {!n.orderFullyDelivered && (
                    <span
                      className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                      title={`Sipariş kısmen teslim edildi (${n.orderDeliveredQty.toLocaleString("tr-TR")} / ${n.orderTotalQty.toLocaleString("tr-TR")}). Tam teslim sonrası fatura önerilir.`}
                    >
                      Kısmi Teslim
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
</div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto erp-card rounded-xl p-6">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                  İrsaliyeden Fatura
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedNotes[0]?.partyName} · {selected.size} irsaliye
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            {partialOrders.length > 0 && (
              <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/10">
                <p className="text-xs font-bold text-amber-800 dark:text-amber-300">⚠ Kısmi teslimat — fatura önerilmez</p>
                <ul className="mt-1.5 space-y-1 text-xs text-amber-700 dark:text-amber-400">
                  {partialOrders.map((n) => {
                    const remaining = Math.max(0, n.orderTotalQty - n.orderDeliveredQty);
                    return (
                      <li key={n.orderNo}>
                        <b className="font-mono">{n.orderNo}</b>: Kısmi teslimat yapıldı ({n.orderDeliveredQty.toLocaleString("tr-TR")} / {n.orderTotalQty.toLocaleString("tr-TR")} adet).
                        Kalan {remaining.toLocaleString("tr-TR")} adet henüz sevk edilmedi.
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-1.5 text-[11px] text-amber-700/90 dark:text-amber-400/80">
                  Tüm malı teslim ettikten sonra fatura kesmeniz önerilir. Yine de şimdi faturalamak isterseniz aşağıdan devam edebilirsiniz.
                </p>
              </div>
            )}

            {selectedExpenseTotal > 0 && (
              <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 dark:border-sky-500/25 dark:bg-sky-500/10">
                <p className="flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-300">
                  <Ship className="h-3.5 w-3.5" />
                  İhracat masrafı faturaya eklenecek: {fmtTl(selectedExpenseTotal)}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-sky-700/90 dark:text-sky-400/80">
                  Seçilen irsaliyelere girilen gerçek kargo / sigorta / gümrük tutarları
                  ayrı masraf kalemleri olarak faturaya işlenir; dövizli faturada teklifin
                  kuruyla çevrilir. Tutar yanlışsa fatura kesildikten sonra kalem
                  ekranından düzeltebilirsin.
                </p>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                fd.set("deliveryNoteIds", JSON.stringify([...selected]));
                startTransition(async () => {
                  const res = await createInvoiceFromDeliveryNotes(fd);
                  if (res.ok) {
                    showToast("Fatura oluşturuldu.", "success");
                    if ("muhasebeUyarisi" in res && res.muhasebeUyarisi) {
                      showToast(`Muhasebe fişi kesilemedi: ${res.muhasebeUyarisi}`, "error");
                    }
                    setOpen(false);
                    setSelected(new Set());
                  } else {
                    showToast(res.error ?? "İşlem başarısız", "error");
                  }
                });
              }}
              className="space-y-4"
            >
              <label className="block text-xs font-medium text-slate-500">
                Fatura No *
                <input name="invoiceNo" required className={`mt-1 ${inputCls}`} placeholder="FTR-2026-001" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-slate-500">
                  Fatura Tarihi
                  <input
                    name="issueDate"
                    type="date"
                    defaultValue={new Date().toISOString().slice(0, 10)}
                    className={`mt-1 ${inputCls}`}
                  />
                </label>
                <label className="text-xs font-medium text-slate-500">
                  Vade Tarihi *
                  <input
                    name="dueDate"
                    type="date"
                    required
                    defaultValue={(() => {
                      const days = selectedNotes[0]?.paymentTermDays ?? 30;
                      const d = new Date();
                      d.setDate(d.getDate() + days);
                      return d.toISOString().slice(0, 10);
                    })()}
                    className={`mt-1 ${inputCls}`}
                  />
                </label>
              </div>
              {selectedNotes[0] && selectedNotes[0].currency !== "TRY" && (
                <label className="block text-xs font-medium text-slate-500">
                  Kur (1 {selectedNotes[0].currency} = TL)
                  <KurAlani
                    currency={selectedNotes[0].currency}
                    yon={selectedNotes[0].partyType === "MUSTERI" ? "alis" : "satis"}
                    className={`mt-1 ${inputCls}`}
                  />
                </label>
              )}
              <label className="block text-xs font-medium text-slate-500">
                Not (opsiyonel)
                <textarea name="notes" rows={2} className={`mt-1 ${inputCls}`} />
              </label>

              <ul className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {selectedNotes.map((n) => (
                  <li key={n.id} className="font-mono">
                    {n.deliveryNo} · {n.orderNo}
                  </li>
                ))}
              </ul>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button type="button" onClick={() => setOpen(false)} className="erp-btn-secondary" disabled={pending}>
                  Vazgeç
                </button>
                <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-50">
                  {pending ? "Oluşturuluyor..." : partialOrders.length > 0 ? "Yine de Faturala" : "Faturayı Kes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
