"use client";

import { Badge } from "@/components/Badge";
import InfoPopover from "@/components/InfoPopover";

export default function SegmentInfo() {
  return (
    <InfoPopover label="Segment açıklaması" iconHoverClass="hover:text-blue-500">
        <span className="mb-3 block border-b border-slate-100 dark:border-slate-800 pb-2 font-bold tracking-wide text-blue-600 dark:text-blue-400 uppercase text-[10px]">Müşteri Segmentleri</span>
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-emerald-500/20 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">A</span>
            <span className="mt-1 text-xs font-medium leading-snug text-emerald-950 dark:text-emerald-50">Düzenli / her hafta sipariş veren</span>
          </div>
          
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-amber-500/20 text-[11px] font-bold text-amber-700 dark:text-amber-400">B</span>
            <span className="mt-1 text-xs font-medium leading-snug text-amber-950 dark:text-amber-50">1+ ay sipariş vermeyen</span>
          </div>
          
          <div className="flex items-start gap-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-rose-500/20 text-[11px] font-bold text-rose-700 dark:text-rose-400">C</span>
            <span className="mt-1 text-xs font-medium leading-snug text-rose-950 dark:text-rose-50">2+ ay sipariş vermeyen</span>
          </div>
          
          <div className="flex items-start gap-3 rounded-lg border border-violet-500/20 bg-violet-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-violet-500/20 text-[11px] font-bold text-violet-700 dark:text-violet-400">P</span>
            <span className="mt-1 text-xs font-medium leading-snug text-violet-950 dark:text-violet-50">Potansiyel müşteri</span>
          </div>
          
          <div className="flex items-start gap-3 rounded-lg border border-slate-500/20 bg-slate-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-500/20 text-[11px] font-bold text-slate-700 dark:text-slate-400">K</span>
            <span className="mt-1 text-xs font-medium leading-snug text-slate-900 dark:text-slate-50">Kaybedilen müşteri</span>
          </div>
        </div>
    </InfoPopover>
  );
}
