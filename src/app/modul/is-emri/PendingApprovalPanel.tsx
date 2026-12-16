"use client";

import { useState, useTransition } from "react";
import { BellRing, Check, X } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatDurationMinutes } from "@/lib/duration";
import { approveStep, rejectStep } from "./actions";

export type PendingStep = {
  id: string;
  name: string;
  workOrderNo: string;
  orderNo: string;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  delayReason: string | null;
};

const DELAY_LABELS: Record<string, string> = {
  ARIZA: "Makine Arızası",
  USTA_YOK: "Usta / Personel Yokluğu",
  HAMMADDE_YOK: "Hammadde / Malzeme Eksik",
  TAKIM_KIRILDI: "Takım Kırılması / Sarf Eksik",
  DIGER: "Diğer",
};

export default function PendingApprovalPanel({ steps }: { steps: PendingStep[] }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (steps.length === 0) return null;

  function handle(action: "approve" | "reject", stepId: string) {
    setBusyId(stepId);
    startTransition(async () => {
      const res =
        action === "approve" ? await approveStep(stepId) : await rejectStep(stepId);
      setBusyId(null);
      if (res?.ok) {
        showToast(action === "approve" ? "Adım onaylandı — durum güncellendi." : "Adım reddedildi, üretime geri gönderildi.", "success");
      } else {
        showToast(res?.error ?? "İşlem başarısız.", "error");
      }
    });
  }

  return (
    <div className="mb-6 rounded-2xl border border-orange-300 bg-orange-50 p-5 dark:border-orange-500/30 dark:bg-orange-500/10">
      <div className="mb-3 flex items-center gap-2">
        <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-orange-500 text-white">
          <BellRing className="h-4 w-4" />
          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] font-bold text-white">
            {steps.length}
          </span>
        </span>
        <div>
          <h2 className="text-sm font-bold text-orange-900 dark:text-orange-300">Şef Onayı Bekleyen Adımlar</h2>
          <p className="text-[11px] text-orange-700/80 dark:text-orange-400/80">
            Operatör bildirimleri — onaylanmadan iş emri ve sipariş durumu ilerlemez.
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {steps.map((s) => {
          const overrun =
            s.estimatedMinutes != null && s.actualMinutes != null && s.actualMinutes > s.estimatedMinutes;
          return (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-white px-4 py-3 dark:border-orange-500/20 dark:bg-zinc-900/60"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                  {s.name}
                  <span className="ml-2 font-mono text-[11px] font-medium text-slate-400">
                    {s.workOrderNo} · {s.orderNo}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                  Gerçekleşen: <b>{formatDurationMinutes(s.actualMinutes)}</b>
                  {s.estimatedMinutes ? <> · Tahmini: {formatDurationMinutes(s.estimatedMinutes)}</> : null}
                  {overrun && (
                    <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-400">
                      Süre aşımı{s.delayReason ? `: ${DELAY_LABELS[s.delayReason] ?? s.delayReason}` : ""}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={pending && busyId === s.id}
                  onClick={() => handle("approve", s.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" /> Onayla
                </button>
                <button
                  type="button"
                  disabled={pending && busyId === s.id}
                  onClick={() => handle("reject", s.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:bg-transparent dark:hover:bg-rose-500/10"
                >
                  <X className="h-3.5 w-3.5" /> Reddet
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
