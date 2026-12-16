"use client";

import { Calendar, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { formatDurationMinutes } from "@/lib/duration";
import { Badge } from "@/components/Badge";

function calculateDelay(plannedEnd: Date | null, status: string): number {
  if (!plannedEnd) return 0;
  const now = new Date();
  if (status === "TAMAMLANDI") return 0;
  const diffTime = now.getTime() - new Date(plannedEnd).getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

export default function WorkOrderTimeline({
  plannedStart,
  plannedEnd,
  status,
  totalEstimatedMin,
  totalActualMin,
  completedStepsCount,
  totalStepsCount,
}: {
  plannedStart: Date | null;
  plannedEnd: Date | null;
  status: string;
  totalEstimatedMin: number;
  totalActualMin: number;
  completedStepsCount: number;
  totalStepsCount: number;
}) {
  const delayDays = calculateDelay(plannedEnd, status);
  const progressPercent = totalStepsCount > 0 ? Math.round((completedStepsCount / totalStepsCount) * 100) : 0;

  return (
    <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-6">
      
      <div className="erp-card rounded-2xl p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          Üretim İlerlemesi
        </h3>
        <div className="flex items-end justify-between mb-2">
          <span className="text-3xl font-bold text-slate-900 dark:text-white">{progressPercent}%</span>
          <span className="text-sm font-medium text-slate-500">{completedStepsCount} / {totalStepsCount} Adım</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.05]">
          <div 
            className="h-full rounded-full bg-emerald-500 transition-all duration-500" 
            style={{ width: `${progressPercent}%` }} 
          />
        </div>
      </div>

      <div className="erp-card rounded-2xl p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-sky-500" />
          Planlanan Tarihler
        </h3>
        <div className="space-y-3">
          <div className="flex justify-between items-center text-sm border-b border-slate-100 dark:border-white/[0.06] pb-2">
            <span className="text-slate-500">Başlangıç:</span>
            <span className="font-medium text-slate-800 dark:text-zinc-200">
              {plannedStart ? new Intl.DateTimeFormat("tr-TR").format(new Date(plannedStart)) : "Belirtilmedi"}
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-slate-500">Bitiş Hedefi:</span>
            <span className="font-medium text-slate-800 dark:text-zinc-200">
              {plannedEnd ? new Intl.DateTimeFormat("tr-TR").format(new Date(plannedEnd)) : "Belirtilmedi"}
            </span>
          </div>
          {delayDays > 0 && (
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              <AlertCircle className="h-3.5 w-3.5" />
              {delayDays} gün gecikme var!
            </div>
          )}
        </div>
      </div>

      <div className="erp-card rounded-2xl p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-500" />
          Operasyon Süreleri
        </h3>
        <div className="space-y-3">
          <div className="flex justify-between items-center text-sm border-b border-slate-100 dark:border-white/[0.06] pb-2">
            <span className="text-slate-500">Tahmini Toplam:</span>
            <span className="font-medium text-slate-800 dark:text-zinc-200">{formatDurationMinutes(totalEstimatedMin)}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-slate-500">Gerçekleşen:</span>
            <span className={`font-medium ${totalActualMin > totalEstimatedMin ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
              {formatDurationMinutes(totalActualMin)}
            </span>
          </div>
          {totalActualMin > totalEstimatedMin && totalEstimatedMin > 0 && (
            <div className="mt-2 flex items-center justify-between text-xs text-rose-500">
              <span>Süre aşımı:</span>
              <span className="font-bold">+{formatDurationMinutes(totalActualMin - totalEstimatedMin)}</span>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
