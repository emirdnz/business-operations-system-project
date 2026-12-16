"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, X, Factory, ShieldCheck, Truck } from "lucide-react";

export type RevisionAlertData = {
  stageLabel: string;
  stage: string;
  dateLabel: string;
  userName?: string;
  changes: { description: string; oldQty: number; newQty: number }[];
  totals: { ordered: number; produced: number; qcApproved: number; delivered: number };
  newDocs: { workOrders: string[]; qualityChecks: string[]; deliveryNotes: string[] };
};

const fmt = (n: number) => n.toLocaleString("tr-TR");

export default function OrderRevisionAlert({
  orderNo,
  data,
}: {
  orderNo: string;
  data: RevisionAlertData;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const totalIncrease = data.changes.reduce((s, c) => s + Math.max(0, c.newQty - c.oldQty), 0);
  const totalDecrease = data.changes.reduce((s, c) => s + Math.max(0, c.oldQty - c.newQty), 0);
  const { ordered, produced, qcApproved, delivered } = data.totals;

  const pendingQc = Math.max(0, ordered - qcApproved);
  const pendingDelivery = Math.max(0, qcApproved - delivered);

  const isCritical = data.stage === "TESLIMAT" || data.stage === "KALITE";

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Sipariş revize edildi — ${data.stageLabel}`}
        aria-label="Sipariş revizyon uyarısı"
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide transition ${
          isCritical
            ? "border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
            : "border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/[0.12]"
        }`}
      >
        <AlertTriangle className="h-3 w-3" />
        Revize
      </button>

      {open && (
        <div
          ref={boxRef}
          role="dialog"
          aria-label={`${orderNo} revizyon detayı`}
          className="absolute left-1/2 top-full z-50 mt-1.5 w-[22rem] -translate-x-1/2 overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl dark:border-white/10 dark:bg-[var(--color-panel)]"
        >
          <div
            className={`flex items-start justify-between gap-2 border-b px-3 py-2.5 ${
              isCritical
                ? "border-amber-200 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10"
                : "border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.03]"
            }`}
          >
            <div className="min-w-0">
              <p
                className={`text-[11px] font-bold leading-tight ${
                  isCritical
                    ? "text-amber-900 dark:text-amber-300"
                    : "text-slate-700 dark:text-zinc-200"
                }`}
              >
                Bu sipariş {data.stageLabel} revize edildi
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-zinc-400">
                {orderNo} · {data.dateLabel}
                {data.userName ? ` · ${data.userName}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="shrink-0 rounded p-0.5 text-slate-400 transition hover:bg-black/5 hover:text-slate-600 dark:hover:bg-white/10"
              aria-label="Kapat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="px-3 py-2.5">
            <ul className="space-y-1">
              {data.changes.map((c, i) => (
                <li key={i} className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="truncate text-slate-600 dark:text-zinc-300">{c.description}</span>
                  <span className="shrink-0 font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {fmt(c.oldQty)} → {fmt(c.newQty)}
                    <span
                      className={`ml-1 font-sans ${
                        c.newQty > c.oldQty
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      ({c.newQty > c.oldQty ? "+" : ""}
                      {fmt(c.newQty - c.oldQty)})
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-2.5 grid grid-cols-4 gap-1.5 rounded-lg bg-slate-50 p-2 dark:bg-white/[0.03]">
              {[
                { label: "Sipariş", value: ordered },
                { label: "Üretilen", value: produced },
                { label: "Kalite", value: qcApproved },
                { label: "Teslim", value: delivered },
              ].map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-[9px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {s.label}
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] font-bold text-slate-800 dark:text-zinc-100">
                    {fmt(s.value)}
                  </p>
                </div>
              ))}
            </div>

            {(pendingQc > 0 || pendingDelivery > 0 || totalDecrease > 0) && (
              <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 dark:border-amber-500/25 dark:bg-amber-500/10">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-400">
                  Yapılması gereken
                </p>
                <ul className="mt-1 space-y-0.5 text-[11px] leading-snug text-amber-900 dark:text-amber-300/90">
                  {pendingQc > 0 && (
                    <li>
                      <strong className="font-semibold">{fmt(pendingQc)} adet</strong> için üretim ve
                      kalite onayı bekleniyor
                    </li>
                  )}
                  {pendingDelivery > 0 && (
                    <li>
                      <strong className="font-semibold">{fmt(pendingDelivery)} adet</strong> sevk
                      edilmeyi bekliyor
                    </li>
                  )}
                  {totalDecrease > 0 && (
                    <li>
                      Miktar <strong className="font-semibold">{fmt(totalDecrease)} adet</strong>{" "}
                      azaltıldı — fazla üretim/stok kontrol edilmeli
                    </li>
                  )}
                </ul>
              </div>
            )}

            {(data.newDocs.workOrders.length > 0 ||
              data.newDocs.qualityChecks.length > 0 ||
              data.newDocs.deliveryNotes.length > 0) && (
              <div className="mt-2.5 border-t border-slate-200 pt-2 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                  Revizyondan sonra oluşan fişler
                </p>
                <div className="mt-1.5 space-y-1">
                  {data.newDocs.workOrders.length > 0 && (
                    <DocLine
                      icon={<Factory className="h-3 w-3" />}
                      href="/modul/is-emri"
                      items={data.newDocs.workOrders}
                      tone="indigo"
                    />
                  )}
                  {data.newDocs.qualityChecks.length > 0 && (
                    <DocLine
                      icon={<ShieldCheck className="h-3 w-3" />}
                      href="/modul/kalite"
                      items={data.newDocs.qualityChecks}
                      tone="emerald"
                    />
                  )}
                  {data.newDocs.deliveryNotes.length > 0 && (
                    <DocLine
                      icon={<Truck className="h-3 w-3" />}
                      href="/modul/teslimat"
                      items={data.newDocs.deliveryNotes}
                      tone="sky"
                    />
                  )}
                </div>
              </div>
            )}

            {totalIncrease > 0 && data.newDocs.workOrders.length === 0 && (
              <p className="mt-2 rounded-md bg-rose-50 px-2 py-1.5 text-[10px] font-medium leading-snug text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
                Miktar arttı ancak revizyondan sonra ek iş emri açılmamış — üretim planlanmalı.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DocLine({
  icon,
  href,
  items,
  tone,
}: {
  icon: React.ReactNode;
  href: string;
  items: string[];
  tone: "indigo" | "emerald" | "sky";
}) {
  const tones = {
    indigo: "text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10",
    emerald: "text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10",
    sky: "text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-500/10",
  } as const;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {items.map((no) => (
        <Link
          key={no}
          href={href}
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${tones[tone]}`}
        >
          {icon}
          {no}
        </Link>
      ))}
    </div>
  );
}
