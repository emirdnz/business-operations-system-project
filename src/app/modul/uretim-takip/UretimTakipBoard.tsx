"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, MousePointerClick, AlertTriangle } from "lucide-react";
import UretimTakipCard from "./UretimTakipCard";
import UretimTakipDrawer from "./UretimTakipDrawer";
import {
  PRODUCTION_STAGES,
  isActiveOrder,
  isOrderOverdue,
  matchesStage,
  type UretimTakipOrder,
} from "@/lib/production-tracking";

export default function UretimTakipBoard({
  orders,
  canEdit,
}: {
  orders: UretimTakipOrder[];
  canEdit: boolean;
}) {
  const [query, setQuery] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const openOrder = openId ? (orders.find((o) => o.id === openId) ?? null) : null;

  useEffect(() => {
    if (openId && !orders.some((o) => o.id === openId)) setOpenId(null);
  }, [orders, openId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    return orders.filter((o) => {
      if (!showCompleted && !isActiveOrder(o.status)) return false;
      if (overdueOnly && !isOrderOverdue(o)) return false;
      if (!q) return true;
      return (
        o.orderNo.toLocaleLowerCase("tr").includes(q) ||
        o.partyName.toLocaleLowerCase("tr").includes(q) ||
        (o.firstItemDescription?.toLocaleLowerCase("tr").includes(q) ?? false)
      );
    });
  }, [orders, query, overdueOnly, showCompleted]);

  const visibleStages = showCompleted
    ? PRODUCTION_STAGES
    : PRODUCTION_STAGES.filter((s) => s.key !== "TAMAMLANDI");

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-sky-200/80 bg-sky-50/60 px-4 py-3 dark:border-sky-500/20 dark:bg-sky-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
            <MousePointerClick className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-sky-900 dark:text-sky-100">Operasyon merkezi</p>
            <p className="text-xs text-sky-700/80 dark:text-sky-300/80">
              {canEdit
                ? "Karta tıklayın: detay sağdan açılır. Aşama geçişini karttaki butondan tek tıkla yapabilirsiniz."
                : "Karta tıklayın: detay sağdan açılır. Rolünüzde aşama değiştirme yetkisi yok."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] font-medium">
          <span className="rounded-full bg-white/80 px-2.5 py-1 text-slate-600 dark:bg-zinc-900/60 dark:text-zinc-300">
            {filtered.length} sipariş gösteriliyor
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Sipariş no, firma veya parça ara..."
            className="erp-field w-full rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOverdueOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              overdueOnly
                ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
                : "erp-btn-secondary"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Sadece gecikenler
          </button>
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              showCompleted
                ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-300"
                : "erp-btn-secondary"
            }`}
          >
            Tamamlananları göster
          </button>
        </div>
      </div>

      <div className="flex w-full gap-4 overflow-x-auto pb-4 pt-1 snap-x snap-mandatory min-h-[520px]">
        {visibleStages.map((stage) => {
          const stageOrders = filtered.filter((o) => matchesStage(o.status, stage.key));
          const StageIcon = stage.icon;

          return (
            <div key={stage.key} className="flex w-[320px] min-w-[320px] snap-center flex-col">
              <div className="mb-3 flex items-center justify-between">
                <div className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${stage.color} ${stage.border}`}>
                  <StageIcon className="h-3 w-3" />
                  {stage.label}
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                  {stageOrders.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/50 p-2.5 dark:border-white/[0.04] dark:bg-zinc-900/20">
                {stageOrders.length === 0 ? (
                  <div className="flex min-h-[120px] items-center justify-center rounded-xl border border-dashed border-slate-200 px-3 text-center text-xs font-medium text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
                    Bu aşamada sipariş yok
                  </div>
                ) : (
                  stageOrders.map((order) => (
                    <UretimTakipCard
                      key={order.id}
                      order={order}
                      canEdit={canEdit}
                      onOpen={(o) => setOpenId(o.id)}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <UretimTakipDrawer order={openOrder} canEdit={canEdit} onClose={() => setOpenId(null)} />
    </div>
  );
}
