"use client";

import { useState } from "react";
import { MessageCircle, X, Wrench } from "lucide-react";

export default function ZeynepWidget() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg transition hover:scale-105 print:hidden"
        title="Zeynep — Asistan (yapım aşamasında)"
        aria-label="Zeynep asistan"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-amber-400 text-[10px] font-black text-amber-950 dark:border-[var(--color-background)]">
            !
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Zeynep asistan durumu"
          className="fixed bottom-24 right-5 z-50 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)] print:hidden"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-[var(--color-panel-border)]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-zinc-300">
                <Wrench className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight text-slate-900 dark:text-zinc-100">
                  Zeynep
                </p>
                <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                  Yapım aşamasında
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="px-4 py-4">
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">
              ERP asistanı şu an geliştiriliyor. Hazır olduğunda sipariş, teklif, stok ve üretim
              verilerinize buradan doğrudan soru sorabileceksiniz.
            </p>
            <p className="mt-2.5 text-[12px] leading-relaxed text-slate-400 dark:text-zinc-500">
              Asistan motoru kurum içinde yazılacaktır.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
