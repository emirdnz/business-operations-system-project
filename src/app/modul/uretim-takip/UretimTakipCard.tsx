"use client";

import { useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, ExternalLink, ClipboardList, Loader2, Lock, ShieldCheck } from "lucide-react";
import { BadgeCritical } from "@/components/Badge";
import { useToast } from "@/components/ToastProvider";
import { updateOrderStatus } from "@/app/modul/siparis/actions";
import { getDaysRemaining, stageActionFor, type UretimTakipOrder } from "@/lib/production-tracking";

function TerminBadge({ order }: { order: UretimTakipOrder }) {
  const daysRem = getDaysRemaining(order.dueDate);

  if (["TAMAMLANDI", "TESLIM"].includes(order.status)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3" />
        Tamamlandı
      </span>
    );
  }

  if (daysRem === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
        <Clock className="h-3 w-3" />
        Termin yok
      </span>
    );
  }

  if (daysRem < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400">
        <AlertTriangle className="h-3 w-3" />
        {Math.abs(daysRem)} gün gecikti
      </span>
    );
  }

  if (daysRem <= 3) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-400">
        <AlertTriangle className="h-3 w-3" />
        {daysRem === 0 ? "Bugün" : `${daysRem} gün kaldı`}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
      <CheckCircle2 className="h-3 w-3" />
      {daysRem} gün kaldı
    </span>
  );
}

function ProgressPill({
  ok,
  warn,
  label,
}: {
  ok: boolean;
  warn?: boolean;
  label: string;
}) {
  const tone = ok
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400"
    : warn
      ? "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400"
      : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400";

  return (
    <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${tone}`}>
      {label}
    </span>
  );
}

export default function UretimTakipCard({
  order,
  canEdit,
  onOpen,
}: {
  order: UretimTakipOrder;
  canEdit: boolean;
  onOpen: (order: UretimTakipOrder) => void;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  const initials = order.partyName.substring(0, 2).toUpperCase();
  const woLabel =
    order.workOrderTotal === 0
      ? "İE yok"
      : `${order.workOrderCompleted}/${order.workOrderTotal} İE`;
  const siparisHref = `/modul/siparis?q=${encodeURIComponent(order.orderNo)}`;
  const aksiyon = stageActionFor(order);

  function ilerlet() {
    if (!aksiyon || aksiyon.blockedReason) return;
    startTransition(async () => {
      const res = await updateOrderStatus(order.id, aksiyon!.status);
      if (res?.ok) showToast(`${order.orderNo} → ${aksiyon!.label}`, "success");
      else showToast(res?.error || "Durum güncellenemedi.", "error");
    });
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(order)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(order);
        }
      }}
      className="erp-card erp-card-interactive group cursor-pointer rounded-xl p-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-100 to-slate-200 text-[10px] font-bold text-slate-600 dark:from-zinc-800 dark:to-zinc-700 dark:text-zinc-300">
            {initials}
          </div>
          <div className="min-w-0">
            <span className="block truncate text-sm font-bold text-slate-800 group-hover:text-sky-600 dark:text-zinc-100 dark:group-hover:text-sky-400">
              {order.orderNo}
            </span>
            <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">{order.partyName}</p>
          </div>
        </div>
        {order.priority === "ACIL" && <BadgeCritical>Acil</BadgeCritical>}
      </div>

      {order.firstItemDescription && (
        <p className="mb-2.5 line-clamp-2 text-[11px] leading-snug text-slate-600 dark:text-zinc-400">
          {order.firstItemDescription}
        </p>
      )}

      <div className="mb-2.5 flex flex-wrap gap-1">
        <ProgressPill ok={order.hasBom} label={order.hasBom ? "BOM ✓" : "BOM yok"} />
        <ProgressPill
          ok={order.workOrderTotal > 0 && order.workOrderCompleted === order.workOrderTotal}
          warn={order.workOrderInProgress > 0}
          label={woLabel}
        />
        <ProgressPill
          ok={order.qualityPassed}
          label={order.qualityPassed ? "Kalite ✓" : order.qualityCount > 0 ? "Kalite bekliyor" : "Kalite yok"}
        />
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-white/[0.04]">
        <TerminBadge order={order} />
        <span className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">
          {order.itemCount} kalem
        </span>
      </div>

      {aksiyon && canEdit && (
        <button
          type="button"
          disabled={pending || !!aksiyon.blockedReason}
          title={aksiyon.blockedReason ?? undefined}
          onClick={(e) => {
            e.stopPropagation();
            ilerlet();
          }}
          className={`mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
            aksiyon.blockedReason
              ? "cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-500"
              : "bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60"
          }`}
        >
          {pending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : aksiyon.blockedReason ? (
            <Lock className="h-3 w-3" />
          ) : (
            <ArrowRight className="h-3 w-3" />
          )}
          {aksiyon.label}
        </button>
      )}

      <div className="mt-2 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
        <Link
          href={siparisHref}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
        >
          Sipariş <ExternalLink className="h-2.5 w-2.5" />
        </Link>
        {order.workOrderTotal > 0 && (
          <Link
            href="/modul/is-emri"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            <ClipboardList className="h-2.5 w-2.5" />
            İş Emri
          </Link>
        )}
        {order.qualityCount > 0 && (
          <Link
            href="/modul/kalite"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            <ShieldCheck className="h-2.5 w-2.5" />
            Kalite
          </Link>
        )}
      </div>
    </article>
  );
}
