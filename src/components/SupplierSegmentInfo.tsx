"use client";

import { Badge } from "@/components/Badge";
import InfoPopover from "@/components/InfoPopover";

export default function SupplierSegmentInfo() {
  return (
    <InfoPopover label="Tedarikçi segment açıklaması" iconHoverClass="hover:text-sky-500">
        <span className="mb-3 block border-b border-slate-100 dark:border-slate-800 pb-2 font-bold tracking-wide text-sky-600 dark:text-sky-400 uppercase text-[10px]">Tedarikçi Segmentleri</span>
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-emerald-500/20 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">A</span>
            <span className="mt-1 text-xs font-medium leading-snug text-emerald-950 dark:text-emerald-50">Sorunsuz mal, sorunsuz teslimat.</span>
          </div>
          
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-amber-500/20 text-[11px] font-bold text-amber-700 dark:text-amber-400">B</span>
            <span className="mt-1 text-xs font-medium leading-snug text-amber-950 dark:text-amber-50">Ara sıra sorunlu / Hafif gecikmeli.</span>
          </div>
          
          <div className="flex items-start gap-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-rose-500/20 text-[11px] font-bold text-rose-700 dark:text-rose-400">C</span>
            <span className="mt-1 text-xs font-medium leading-snug text-rose-950 dark:text-rose-50">Sürekli problem yaratan / Mecbur kalınmadıkça çalışılmamalı.</span>
          </div>
        </div>
    </InfoPopover>
  );
}
