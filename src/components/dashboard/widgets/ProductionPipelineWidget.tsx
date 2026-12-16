import Link from "next/link";
import { Factory } from "lucide-react";
import type { PipelineStage } from "@/lib/dashboard-pipeline";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

export default function ProductionPipelineWidget({
  stages,
  totalOpen,
}: {
  stages: PipelineStage[];
  totalOpen: number;
}) {
  return (
    <div className="erp-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[var(--color-panel-border)]">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950/40">
            <Factory className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-[var(--color-heading)]">Üretim Hattı</h3>
            <p className="text-xs text-slate-500">{totalOpen} açık sipariş</p>
          </div>
        </div>
        <Link href="/modul/uretim-takip" className="text-xs font-semibold text-sky-600 hover:underline">
          Takip →
        </Link>
      </div>

      <div className="overflow-x-auto p-4">
        <div className="flex min-w-[640px] gap-3">
          {stages.map((stage) => (
            <div
              key={stage.id}
              className="flex min-w-[120px] flex-1 flex-col rounded-xl border border-slate-200/80 bg-slate-50/50 dark:border-white/10 dark:bg-zinc-900/30"
            >
              <div className="border-b border-inherit px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{stage.label}</p>
                <p className="text-lg font-bold tabular-nums text-slate-800 dark:text-zinc-100">{stage.count}</p>
              </div>
              <ul className="flex-1 space-y-1 p-2">
                {stage.orders.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={o.href}
                      className="block rounded-lg border border-transparent px-2 py-1.5 text-xs transition hover:border-sky-200 hover:bg-white dark:hover:bg-zinc-950"
                    >
                      <p className="font-semibold text-slate-800 dark:text-zinc-200">{o.orderNo}</p>
                      <p className="truncate text-[10px] text-slate-500">{o.customerName}</p>
                      {o.dueDate && (
                        <p className={`text-[10px] ${o.overdue ? "font-medium text-rose-600" : "text-slate-400"}`}>
                          {fmtDate(o.dueDate)}
                        </p>
                      )}
                    </Link>
                  </li>
                ))}
                {stage.orders.length === 0 && (
                  <li className="px-2 py-3 text-center text-[10px] text-slate-400">—</li>
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
