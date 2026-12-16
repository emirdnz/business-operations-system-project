"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { History, X } from "lucide-react";
import { Badge } from "@/components/Badge";
import { movementType } from "@/lib/constants";

function fmtDate(d: Date | string) {
  const dateObj = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(dateObj);
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

export default function MovementHistoryModal({
  movements,
  unit,
}: {
  movements: any[];
  unit: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)] dark:text-zinc-200 dark:hover:bg-white/[0.04]"
      >
        <History className="h-4 w-4 text-sky-500" />
        Hareketleri Gör
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-white/[0.08]">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/[0.08]">
              <h3 className="text-xl font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <History className="h-5 w-5 text-sky-500" />
                Hareket Geçmişi
              </h3>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.05] dark:hover:text-slate-300 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-5">
              <div className="overflow-x-auto w-full">
<table className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
                  <tr>
                    <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tarih</th>
                    <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tip</th>
                    <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">Miktar</th>
                    <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">Bakiye</th>
                    <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Lot</th>
                    <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Kaynak</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map(({ mv, balance }) => {
                    const t = movementType(mv.type);
                    const isIn = mv.type === "GIRIS";
                    return (
                      <tr key={mv.id} className="transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                        <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3.5 text-slate-500 dark:border-[var(--color-panel-border)]">{fmtDate(mv.date)}</td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3.5 dark:border-[var(--color-panel-border)]"><Badge className={t.badge}>{t.label}</Badge></td>
                        <td className={`whitespace-nowrap border-b border-slate-100 px-5 py-3.5 text-right font-semibold dark:border-[var(--color-panel-border)] ${isIn ? "text-emerald-600" : "text-rose-600"}`}>
                          {isIn ? "+" : "−"}{fmtNum(mv.quantity)} {mv.unit}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3.5 text-right font-medium text-slate-700 dark:border-[var(--color-panel-border)] dark:text-[var(--color-text)]">
                          {fmtNum(balance)} {unit}
                        </td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3.5 font-mono text-xs text-slate-400 dark:border-[var(--color-panel-border)]">{mv.lotNo ?? "—"}</td>
                        <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3.5 text-xs text-slate-500 dark:border-[var(--color-panel-border)]">
                          {mv.supplier?.companyName ?? mv.order?.orderNo ?? (mv.note ? mv.note : "—")}
                          {mv.unitPrice != null && Number(mv.unitPrice) > 0 && (
                            <span className="ml-1 text-slate-400">· {fmtNum(Number(mv.unitPrice))} ₺/{unit}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {movements.length === 0 && (
                    <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-400">Bu malzeme için hareket kaydı yok.</td></tr>
                  )}
                </tbody>
              </table>
</div>
            </div>
            <div className="border-t border-slate-100 bg-slate-50 p-4 text-right dark:border-white/[0.08] dark:bg-slate-900/50 rounded-b-2xl">
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg bg-slate-200 px-5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-300 dark:bg-neutral-900 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
