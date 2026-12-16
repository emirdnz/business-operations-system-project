"use client";

import Link from "next/link";
import { Fragment } from "react";
import { parseDateKey } from "@/lib/capacity/week";

export type GanttBar = {
  id: string;
  machineId: string;
  dateKey: string;
  label: string;
  sublabel?: string;
  minutes?: number;
  kind: "assignment" | "routing";
  href?: string;
};

type MachineRow = { id: string; name: string };

const DAY_NAMES = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function barColor(kind: GanttBar["kind"], isWeekend: boolean) {
  if (kind === "routing") return "bg-sky-600/90 text-white";
  if (isWeekend) return "bg-amber-500/85 text-white";
  return "bg-emerald-500/90 text-white";
}

export default function CapacityWeekGantt({
  machines,
  weekDays,
  bars,
  netMinutesPerShift = 540,
}: {
  machines: MachineRow[];
  weekDays: string[];
  bars: GanttBar[];
  netMinutesPerShift?: number;
}) {
  const weekendKeys = new Set(
    weekDays.filter((k) => {
      const d = parseDateKey(k).getDay();
      return d === 0 || d === 6;
    }),
  );

  function barsFor(machineId: string, dateKey: string) {
    return bars.filter((b) => b.machineId === machineId && b.dateKey === dateKey);
  }

  function utilization(machineId: string) {
    const total = bars
      .filter((b) => b.machineId === machineId && b.kind === "assignment")
      .reduce((s, b) => s + (b.minutes ?? 0), 0);
    const capacity = weekDays.filter((k) => !weekendKeys.has(k)).length * netMinutesPerShift;
    if (capacity <= 0) return 0;
    return Math.min(100, Math.round((total / capacity) * 100));
  }

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div
          className="grid gap-px overflow-hidden rounded-2xl border border-[var(--color-panel-border)] bg-[var(--color-panel-border)]"
          style={{ gridTemplateColumns: `10rem repeat(${weekDays.length}, 1fr) 4rem` }}
        >
          <div className="bg-[var(--color-input)] px-3 py-2 text-xs font-semibold uppercase text-[var(--color-text-muted)]">
            Makine
          </div>
          {weekDays.map((key, i) => {
            const d = parseDateKey(key);
            const isWeekend = weekendKeys.has(key);
            return (
              <div
                key={key}
                className={`px-2 py-2 text-center text-xs font-semibold ${
                  isWeekend
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                    : "bg-[var(--color-input)] text-[var(--color-text-muted)]"
                }`}
              >
                <div>{DAY_NAMES[i]}</div>
                <div className="text-[10px] font-normal opacity-80">
                  {d.getDate()}.{d.getMonth() + 1}
                </div>
              </div>
            );
          })}
          <div className="bg-[var(--color-input)] px-2 py-2 text-center text-[10px] font-semibold uppercase text-[var(--color-text-muted)]">
            Doluluk
          </div>

          {machines.map((machine) => {
            const pct = utilization(machine.id);
            return (
              <Fragment key={machine.id}>
                <div
                  key={`${machine.id}-label`}
                  className="flex items-center bg-[var(--color-panel)] px-3 py-3 text-sm font-medium text-[var(--color-heading)]"
                >
                  {machine.name}
                </div>
                {weekDays.map((key) => {
                  const cellBars = barsFor(machine.id, key);
                  const isWeekend = weekendKeys.has(key);
                  return (
                    <div
                      key={`${machine.id}-${key}`}
                      className={`min-h-[4.5rem] space-y-1 bg-[var(--color-panel)] p-1.5 ${
                        isWeekend ? "bg-amber-50/40 dark:bg-amber-500/5" : ""
                      }`}
                    >
                      {cellBars.map((bar) => {
                        const inner = (
                          <div
                            className={`rounded-md px-1.5 py-1 text-[10px] leading-tight shadow-sm ${barColor(bar.kind, isWeekend)}`}
                            title={bar.sublabel ?? bar.label}
                          >
                            <div className="truncate font-semibold">{bar.label}</div>
                            {bar.sublabel && <div className="truncate opacity-90">{bar.sublabel}</div>}
                            {bar.minutes ? <div className="opacity-80">{bar.minutes} dk</div> : null}
                          </div>
                        );
                        return bar.href ? (
                          <Link key={bar.id} href={bar.href} className="block">
                            {inner}
                          </Link>
                        ) : (
                          <div key={bar.id}>{inner}</div>
                        );
                      })}
                    </div>
                  );
                })}
                <div
                  key={`${machine.id}-util`}
                  className="flex flex-col items-center justify-center bg-[var(--color-panel)] px-1"
                >
                  <span
                    className={`text-sm font-bold ${
                      pct >= 90 ? "text-rose-600" : pct >= 70 ? "text-amber-600" : "text-emerald-600"
                    }`}
                  >
                    %{pct}
                  </span>
                </div>
              </Fragment>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-sky-500" /> Vardiya Ataması
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-violet-500" /> Routing Termini
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-400" /> Hafta Sonu
        </span>
      </div>
    </div>
  );
}
