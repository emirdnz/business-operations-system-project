"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { PencilRuler, X } from "lucide-react";
import type { NetWeightCalcState } from "@/lib/net-weight";
import { getOrderItemDrawing, type OrderItemDrawing } from "./actions";

const NetWeightDrawing = dynamic(
  () => import("../teklif/components/NetWeightCalculator").then((m) => m.NetWeightDrawing),
  { ssr: false, loading: () => <p className="py-10 text-center text-sm text-zinc-500">Yükleniyor…</p> },
);

export default function OrderItemDrawingButton({ orderId, itemId }: { orderId: string; itemId: string }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<OrderItemDrawing | null | undefined>(undefined);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState(false);

  useEffect(() => {
    if (!open || data !== undefined) return;
    getOrderItemDrawing(orderId, itemId)
      .then((d) => setData(d))
      .catch(() => setData(null));
  }, [open, data, orderId, itemId]);

  const isImage = !!data?.technicalDrawing && /^data:image\//.test(data.technicalDrawing);
  useEffect(() => {
    const src = data?.technicalDrawing;
    if (!src || isImage) return;
    let url: string | null = null;
    let cancelled = false;
    fetch(src)
      .then((r) => r.blob())
      .then((b) => {
        if (cancelled) return;
        url = URL.createObjectURL(b);
        setFileUrl(url);
      })
      .catch(() => {
        if (!cancelled) setFileError(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, isImage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 inline-flex items-center gap-1 rounded-md border border-sky-200 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 transition hover:bg-sky-50 dark:border-sky-500/30 dark:text-sky-300 dark:hover:bg-sky-500/10"
        title="Teklifteki parça çizimini aç"
      >
        <PencilRuler className="h-3 w-3" />
        Çizim
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden="true" />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Parça çizimi"
              className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#111111]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-6 py-4 dark:border-white/10">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-zinc-800 dark:text-zinc-100">Parça çizimi</h2>
                  {data?.title && <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{data.title}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-white/5 dark:hover:text-zinc-300"
                  aria-label="Kapat"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {data === undefined ? (
                  <p className="py-10 text-center text-sm text-zinc-500">Yükleniyor…</p>
                ) : data === null || (!data.calc && !data.technicalDrawing) ? (
                  <p className="py-10 text-center text-sm text-zinc-500">Bu kalem için teklifte kayıtlı çizim yok.</p>
                ) : (
                  <>
                    {!!data.calc && (
                      <section>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            Ağırlığı resimden hesapla — kayıtlı çizim
                          </p>
                          {data.netWeightGr != null && (
                            <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                              Net {data.netWeightGr.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} g
                            </span>
                          )}
                        </div>
                        <NetWeightDrawing state={data.calc as NetWeightCalcState} />
                      </section>
                    )}
                    {!!data.technicalDrawing && (
                      <section>
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Teknik resim
                        </p>
                        {isImage ? (
                          <img src={data.technicalDrawing} alt="Teknik resim" className="mx-auto max-h-[60vh] rounded-lg border border-zinc-200 dark:border-white/10" />
                        ) : fileUrl ? (
                          <iframe src={fileUrl} title="Teknik resim" className="h-[60vh] w-full rounded-lg border border-zinc-200 dark:border-white/10" />
                        ) : fileError ? (
                          <p className="text-sm text-rose-600 dark:text-rose-400">Teknik resim açılamadı.</p>
                        ) : (
                          <p className="text-sm text-zinc-500">Yükleniyor…</p>
                        )}
                      </section>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
