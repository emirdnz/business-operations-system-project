"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { FolderOpen, X, ExternalLink, FileDown } from "lucide-react";

export type RelatedDocs = {
  workOrders: { id: string; workOrderNo: string }[];
  qualityChecks: { id: string; qualityNo: string | null }[];
  boms: { id: string; code: string; productName: string }[];
  deliveryNotes: { id: string; deliveryNo: string; invoiceId: string | null }[];
  invoices: { id: string; invoiceNo: string; status: string }[];
};

function Section({
  emoji,
  title,
  children,
}: {
  emoji: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-1 py-1.5">
      <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
        {emoji} {title}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

const rowCls =
  "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]";

export default function RelatedDocsPopover({
  orderNo,
  docs,
}: {
  orderNo: string;
  docs: RelatedDocs;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const total =
    docs.workOrders.length +
    docs.qualityChecks.length +
    docs.boms.length +
    docs.deliveryNotes.length +
    docs.invoices.length;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (
        btnRef.current && popRef.current &&
        !btnRef.current.contains(e.target as Node) &&
        !popRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onScroll() { setOpen(false); }
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  useEffect(() => {
    if (open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const width = 300;
      const left = Math.max(8, Math.min(r.left + window.scrollX, window.innerWidth - width - 8));
      setPos({ top: r.bottom + window.scrollY + 6, left });
    }
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Bağlı belgeler: iş emri, kalite, MRP/BOM, irsaliye/fatura"
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-sky-600 dark:text-zinc-400 dark:hover:bg-white/[0.06]"
      >
        <FolderOpen className="h-3.5 w-3.5" />
        Belgeler
        <span className={`flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold ${total > 0 ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300" : "bg-slate-100 text-slate-400 dark:bg-zinc-800"}`}>
          {total}
        </span>
      </button>

      {mounted && open && createPortal(
        <div
          ref={popRef}
          className="absolute z-[9999] w-[300px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 dark:shadow-black/60"
          style={{ top: pos.top, left: pos.left }}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-2 py-1.5 dark:border-white/10">
            <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
              İlişkili Belgeler <span className="font-mono text-[10px] font-medium text-slate-400">{orderNo}</span>
            </p>
            <button type="button" onClick={() => setOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10">
              <X className="h-3 w-3" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto">
            {docs.workOrders.length > 0 && (
              <Section emoji="📋" title="İş Emri Fişleri">
                {docs.workOrders.map((w) => (
                  <Link key={w.id} href={`/modul/is-emri/${w.id}`} className={rowCls} onClick={() => setOpen(false)}>
                    <span className="font-mono">{w.workOrderNo}</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </Link>
                ))}
              </Section>
            )}

            {docs.qualityChecks.length > 0 && (
              <Section emoji="🧪" title="Kalite Kontrol Fişleri">
                {docs.qualityChecks.map((q) => (
                  <a key={q.id} href={`/api/kalite/${q.id}/pdf`} target="_blank" rel="noopener noreferrer" className={rowCls}>
                    <span className="font-mono">{q.qualityNo ?? "Kalite Fişi"}</span>
                    <FileDown className="h-3 w-3 text-slate-400" />
                  </a>
                ))}
              </Section>
            )}

            {docs.boms.length > 0 && (
              <Section emoji="🔧" title="MRP / BOM Reçeteleri">
                {docs.boms.map((b) => (
                  <a key={b.id} href={`/api/mrp/${b.id}/pdf`} target="_blank" rel="noopener noreferrer" className={rowCls} title={b.productName}>
                    <span className="truncate"><span className="font-mono">{b.code}</span> · {b.productName}</span>
                    <FileDown className="h-3 w-3 shrink-0 text-slate-400" />
                  </a>
                ))}
              </Section>
            )}

            {(docs.deliveryNotes.length > 0 || docs.invoices.length > 0) && (
              <Section emoji="📄" title="İrsaliye / Fatura">
                {docs.deliveryNotes.map((d) => (
                  <a key={d.id} href={`/api/teslimat/${d.id}/pdf`} target="_blank" rel="noopener noreferrer" className={rowCls}>
                    <span className="font-mono">{d.deliveryNo}</span>
                    <span className="flex items-center gap-1">
                      {d.invoiceId && <span className="rounded bg-fuchsia-100 px-1 py-0.5 text-[9px] font-bold text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300">Faturalandı</span>}
                      <FileDown className="h-3 w-3 text-slate-400" />
                    </span>
                  </a>
                ))}
                {docs.invoices.map((inv) => (
                  <Link key={inv.id} href={`/modul/fatura/${inv.id}`} className={rowCls} onClick={() => setOpen(false)}>
                    <span className="font-mono">{inv.invoiceNo}</span>
                    <span className="flex items-center gap-1">
                      <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-bold text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">{inv.status}</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </span>
                  </Link>
                ))}
              </Section>
            )}

            {total === 0 && (
              <p className="px-3 py-6 text-center text-xs text-slate-400">
                Bu siparişe bağlı belge yok. İş emri, kalite fişi, reçete ve irsaliyeler oluştukça burada listelenir.
              </p>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
