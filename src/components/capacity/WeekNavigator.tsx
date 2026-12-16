"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, toDateKey } from "@/lib/capacity/week";

export default function WeekNavigator({ weekStart }: { weekStart: string }) {
  const start = new Date(weekStart);
  const prev = toDateKey(addDays(start, -7));
  const next = toDateKey(addDays(start, 7));
  const end = addDays(start, 6);

  const label = `${new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(start)} – ${new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" }).format(end)}`;

  return (
    <div className="flex items-center gap-2">
      <Link
        href={`/modul/kapasite-takvimi?week=${prev}`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
        aria-label="Önceki hafta"
      >
        <ChevronLeft className="h-4 w-4" />
      </Link>
      <span className="min-w-[10rem] text-center text-sm font-semibold text-slate-700 dark:text-zinc-200">{label}</span>
      <Link
        href={`/modul/kapasite-takvimi?week=${next}`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
        aria-label="Sonraki hafta"
      >
        <ChevronRight className="h-4 w-4" />
      </Link>
      <Link
        href="/modul/kapasite-takvimi"
        className="ml-2 rounded-lg px-3 py-1.5 text-xs font-medium text-sky-600 transition hover:bg-sky-50 dark:hover:bg-sky-500/10"
      >
        Bu Hafta
      </Link>
    </div>
  );
}
