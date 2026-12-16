import Link from "next/link";
import { Cpu, Wrench } from "lucide-react";
import { machineStatus } from "@/lib/constants";
import type { MachineFloorItem } from "@/lib/dashboard/load-dashboard";

export default function MachineFloorWidget({
  machines,
  runningCount,
  downCount,
  total,
}: {
  machines: MachineFloorItem[];
  runningCount: number;
  downCount: number;
  total: number;
}) {
  return (
    <div className="erp-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[var(--color-panel-border)]">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-[var(--color-heading)]">Makine Parkuru</h3>
            <p className="text-xs text-slate-500">
              {runningCount} aktif · {downCount} arıza/bakım · {total} toplam
            </p>
          </div>
        </div>
        <Link href="/modul/makine-bakim" className="text-xs font-semibold text-sky-600 hover:underline">
          Tümü →
        </Link>
      </div>

      {machines.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">Kayıtlı makine yok.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4">
          {machines.map((m) => {
            const st = machineStatus(m.status);
            const dotColor = m.down
              ? "bg-rose-500"
              : m.running
                ? "bg-emerald-500 animate-pulse"
                : "bg-slate-300 dark:bg-slate-600";
            return (
              <Link
                key={m.id}
                href={m.href}
                className="rounded-xl border border-slate-200/80 p-3 transition hover:border-sky-300 hover:bg-sky-50/50 dark:border-white/10 dark:hover:bg-sky-950/20"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                  <span className="truncate text-sm font-bold text-slate-800 dark:text-zinc-100">{m.code}</span>
                </div>
                <p className="truncate text-xs text-slate-500">{m.name}</p>
                <p className={`mt-1 text-[10px] font-semibold uppercase ${st.badge}`}>{st.label}</p>
                {m.activeWorkOrderNo ? (
                  <p className="mt-1 truncate text-[10px] text-sky-600">{m.activeWorkOrderNo}</p>
                ) : (
                  <p className="mt-1 text-[10px] text-slate-400">Boş</p>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {downCount > 0 && (
        <div className="flex items-center gap-2 border-t border-slate-100 bg-rose-50/50 px-5 py-2 text-xs text-rose-700 dark:border-white/5 dark:bg-rose-950/20 dark:text-rose-300">
          <Wrench className="h-3.5 w-3.5" />
          {downCount} makine müdahale bekliyor
        </div>
      )}
    </div>
  );
}
