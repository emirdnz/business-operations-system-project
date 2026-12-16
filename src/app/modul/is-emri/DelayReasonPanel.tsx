"use client";

import { useState, useTransition } from "react";
import { Clock } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { ERP_FIELD } from "@/lib/ui-classes";
import { WORK_ORDER_DELAY_REASONS } from "@/lib/constants";
import { updateWorkOrderDelay } from "./actions";

export default function DelayReasonPanel({
  workOrderId,
  reason,
  note,
  updatedAt,
  overdue,
}: {
  workOrderId: string;
  reason: string | null;
  note: string | null;
  updatedAt: string | null;
  overdue: boolean;
}) {
  const { showToast } = useToast();
  const [r, setR] = useState(reason ?? "");
  const [n, setN] = useState(note ?? "");
  const [pending, start] = useTransition();
  const dirty = r !== (reason ?? "") || n !== (note ?? "");

  const save = () =>
    start(async () => {
      const res = await updateWorkOrderDelay(workOrderId, r, n);
      if (res.ok) showToast(r || n ? "Gecikme bilgisi kaydedildi." : "Gecikme bilgisi temizlendi.", "success");
      else showToast(res.error ?? "Kaydedilemedi.", "error");
    });

  return (
    <section
      className={`erp-card mb-6 rounded-2xl p-5 ${overdue && !reason ? "!border-rose-300 dark:!border-rose-500/40" : ""}`}
      data-mutate="true"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[var(--color-heading)]">
          <Clock className="h-4 w-4" /> Gecikme bilgisi
        </h2>
        <span className="text-xs text-slate-500 dark:text-[var(--color-text-muted)]">
          {overdue && !reason
            ? "Termin geçti — sebep girilmemiş"
            : updatedAt
              ? `Son güncelleme: ${new Date(updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`
              : "Genel Bakış'ta görünür"}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_auto] md:items-end">
        <label className="text-xs font-medium text-slate-500">
          Sebep
          <select value={r} onChange={(e) => setR(e.target.value)} className={`mt-1 ${ERP_FIELD}`}>
            <option value="">— Seçilmedi —</option>
            {WORK_ORDER_DELAY_REASONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Açıklama
          <input
            value={n}
            onChange={(e) => setN(e.target.value)}
            maxLength={500}
            placeholder="Örn: Müşteri teslimi Aralık 1. haftaya almamızı istedi"
            className={`mt-1 ${ERP_FIELD}`}
          />
        </label>
        <button type="button" onClick={save} disabled={!dirty || pending} className="erp-btn-primary h-[38px] disabled:opacity-50">
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
    </section>
  );
}
