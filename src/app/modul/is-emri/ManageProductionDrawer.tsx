"use client";

import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
import { Play, CheckCircle2, Factory, X, Clock, Send } from "lucide-react";
import { formatDurationMinutes, durationFromMinutes } from "@/lib/duration";
import { stepStatus } from "@/lib/constants";
import type { DurationUnit } from "@/lib/duration";
import DurationInput from "@/components/DurationInput";
import { FormHint } from "@/components/FormHint";
import { useToast } from "@/components/ToastProvider";
import { updateStep } from "./actions";

type Opt = { id: string; label: string };

type StepType = {
  id: string;
  sequence: number;
  name: string;
  machineId: string | null;
  employeeId: string | null;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  durationUnit?: string | null;
  delayReason?: string | null;
  status: string;
};

type WorkOrderType = {
  id: string;
  workOrderNo: string;
  order: { orderNo: string };
  steps: StepType[];
};

function StepCard({
  step,
  machines,
  employees,
  isLast,
  isOperator,
}: {
  step: StepType;
  machines: Opt[];
  employees: Opt[];
  isLast: boolean;
  isOperator: boolean;
}) {
  const { showToast } = useToast();
  const initialAct = durationFromMinutes(
    step.actualMinutes,
    (step.durationUnit as DurationUnit | undefined) ?? undefined,
  );
  const [machineId, setMachineId] = useState(step.machineId ?? "");
  const [employeeId, setEmployeeId] = useState(step.employeeId ?? "");
  const [actValue, setActValue] = useState<number | null>(initialAct.value);
  const [actUnit, setActUnit] = useState<DurationUnit>(initialAct.unit);
  const [delayReason, setDelayReason] = useState(step.delayReason ?? "");
  const [pending, startTransition] = useTransition();

  const isCompleted = step.status === "TAMAMLANDI";
  const inProgress = step.status === "URETIMDE";
  const isPendingApproval = step.status === "ONAY_BEKLIYOR";

  const actMinutes = actValue == null ? null : actUnit === "SAAT" ? actValue * 60 : actUnit === "GUN" ? actValue * 60 * 24 : actValue;
  const isOverrun = step.estimatedMinutes != null && actMinutes != null && actMinutes > step.estimatedMinutes;

  function handleAction(newStatus: string) {
    const isFinishing = newStatus === "TAMAMLANDI" || newStatus === "ONAY_BEKLIYOR";
    if (isFinishing && (actValue == null || actValue <= 0)) {
      showToast("Lütfen operasyon için harcanan toplam süreyi giriniz.", "error");
      return;
    }
    if (isFinishing && isOverrun && !delayReason) {
      showToast("Gerçekleşen süre tahmini aştı — gecikme sebebi seçmeden gönderemezsiniz.", "error");
      return;
    }

    startTransition(async () => {
      const res = await updateStep(step.id, {
        machineId: machineId || null,
        employeeId: employeeId || null,
        estimatedMinutes: step.estimatedMinutes,
        actualMinutes: actValue,
        actualUnit: actUnit,
        delayReason: delayReason || null,
        status: newStatus,
      });

      if (res?.ok) {
        showToast(
          newStatus === "ONAY_BEKLIYOR"
            ? `"${step.name}" şef onayına gönderildi.`
            : `"${step.name}" adımı durumu güncellendi: ${newStatus}`,
          "success",
        );
      } else {
        showToast((res as { error?: string })?.error ?? "Durum güncellenemedi.", "error");
      }
    });
  }

  const clsInput =
    "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-white/[0.1] dark:bg-zinc-900/60 dark:text-zinc-200 disabled:opacity-60 disabled:cursor-not-allowed [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200";

  return (
    <div className="relative flex gap-4 pl-4 pt-2 group">
      {!isLast && (
        <div className={`absolute left-[27px] top-10 bottom-[-16px] w-[2px] transition-colors ${isCompleted ? "bg-emerald-400 dark:bg-emerald-500/50" : "bg-slate-200 dark:bg-white/[0.08]"}`} />
      )}
      
      <div className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[3px] border-white shadow-sm dark:border-[var(--color-panel)] transition-colors ${
        isCompleted ? "bg-emerald-500 text-zinc-100" : isPendingApproval ? "bg-orange-500 text-zinc-100 shadow-orange-500/30 ring-4 ring-orange-500/20" : inProgress ? "bg-sky-500 text-zinc-100 shadow-sky-500/30 shadow-sm dark:shadow-none ring-4 ring-sky-500/20" : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
      }`}>
        <span className="text-[10px] font-bold">{step.sequence}</span>
      </div>

      <div className={`flex-1 rounded-xl border p-5 shadow-sm mb-6 transition-all duration-300 ${
        isCompleted ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/20 dark:bg-emerald-500/5" : 
        isPendingApproval ? "border-orange-300 bg-orange-50/50 shadow-orange-100/50 dark:border-orange-500/20 dark:bg-orange-500/5" :
        inProgress ? "border-sky-300 bg-sky-50/50 shadow-sky-100/50 dark:border-sky-500/20 dark:bg-sky-500/5 dark:shadow-none translate-x-1" : 
        "border-slate-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/[0.15]"
      }`}>
        <div className="mb-4 flex items-center justify-between">
          <h4 className={`text-base font-bold tracking-tight ${isCompleted ? "text-emerald-900 dark:text-emerald-400" : isPendingApproval ? "text-orange-900 dark:text-orange-400" : inProgress ? "text-sky-900 dark:text-sky-400" : "text-slate-800 dark:text-zinc-200"}`}>
            {step.name}
          </h4>
          <span className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-widest shadow-sm ${
            isCompleted ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" : 
            isPendingApproval ? "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400" :
            inProgress ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-400" : 
            "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
          }`}>
            {stepStatus(step.status)?.label || step.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-5">
          <div>
            <label className="mb-1.5 block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Tezgah / Makine</label>
            <select value={machineId} onChange={(e) => setMachineId(e.target.value)} className={clsInput} disabled={isCompleted || isPendingApproval || isOperator}>
              <option value="">— Seçin —</option>
              {machines.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Operatör</label>
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={clsInput} disabled={isCompleted || isPendingApproval || isOperator}>
              <option value="">— Seçin —</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 mt-4 border-t border-slate-200/60 dark:border-white/5 pt-4">
          
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-5">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider" title="Bu operasyon adımının başından sonuna kadar harcanan toplam süre">
                  <Clock className={`w-3.5 h-3.5 ${inProgress ? "text-sky-500 animate-spin-slow" : "text-slate-400"}`}/> 
                  Toplam Mesai
                </label>
                <DurationInput
                  value={actValue}
                  unit={actUnit}
                  onChange={(v, u) => {
                    setActValue(v);
                    setActUnit(u);
                  }}
                  disabled={isCompleted || isPendingApproval}
                  placeholder="Süre"
                  min={1}
                />
              </div>
              
              {step.estimatedMinutes ? (
                <div className="flex flex-col justify-end pb-1.5 pl-2 border-l border-slate-200 dark:border-white/10">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-0.5">Hedef</span>
                  <span className="text-sm font-extrabold text-slate-600 dark:text-slate-300">
                    {formatDurationMinutes(step.estimatedMinutes)}
                  </span>
                </div>
              ) : null}
            </div>
            
            <div className="flex gap-2 shrink-0">
              {!isCompleted && !isPendingApproval && !inProgress && !isOperator && (
                <button
                  type="button"
                  onClick={() => handleAction("URETIMDE")}
                  disabled={pending}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-700 hover:shadow-sm dark:shadow-none disabled:opacity-50 transition-all active:scale-95"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Başla
                </button>
              )}
              
              {!isCompleted && !isPendingApproval && (isOperator || inProgress || step.status !== "BEKLIYOR") && (
                isOperator ? (
                  <button
                    type="button"
                    onClick={() => handleAction("ONAY_BEKLIYOR")}
                    disabled={pending}
                    className="flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-orange-700 hover:shadow-sm dark:shadow-none disabled:opacity-50 transition-all active:scale-95"
                  >
                    <Send className="h-3.5 w-3.5" /> Şefe Gönder
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAction("TAMAMLANDI")}
                    disabled={pending}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 hover:shadow-sm dark:shadow-none disabled:opacity-50 transition-all active:scale-95"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Adımı Tamamla
                  </button>
                )
              )}
            </div>
          </div>
          
          <div className="mt-2">
             <label className={`mb-1.5 block text-[10px] font-bold uppercase tracking-wider ${isOverrun ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-zinc-400"}`}>
               Gecikme Sebebi {isOverrun ? "— süre aşıldı, ZORUNLU *" : "(süre aşımında zorunlu)"}
             </label>
             <select
               value={delayReason}
               onChange={(e) => setDelayReason(e.target.value)}
               className={`${clsInput} ${isOverrun && !delayReason ? "border-rose-400 ring-2 ring-rose-500/20 dark:border-rose-500/50" : ""}`}
               disabled={isCompleted || isPendingApproval}
             >
               <option value="">— Yok —</option>
               <option value="ARIZA">Makine Arızası</option>
               <option value="USTA_YOK">Usta / Personel Yokluğu</option>
               <option value="HAMMADDE_YOK">Hammadde / Malzeme Eksik</option>
               <option value="TAKIM_KIRILDI">Takım Kırılması / Sarf Eksik</option>
               <option value="DIGER">Diğer</option>
             </select>
          </div>
          
          <FormHint tone="info" className="mt-2">
            <strong className="font-semibold">Toplam Mesai:</strong> Bu adımın tamamlanması için operatörün harcadığı{" "}
            <strong className="font-semibold">toplam</strong> süredir — 1 adet ürün için geçen süre{" "}
            <span className="underline">değildir</span>. Adımı bitirirken doldurulması zorunludur.
          </FormHint>
          
          {isPendingApproval && (
            <div className="mt-2 rounded-lg bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700 border border-orange-200/60 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20">
              ⚠️ Bu adım şef onayı beklemektedir. Yeni bildirim yapamazsınız.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default function ManageProductionDrawer({
  workOrder,
  machines,
  employees,
  onClose,
  sessionRole,
}: {
  workOrder: WorkOrderType;
  machines: Opt[];
  employees: Opt[];
  onClose: () => void;
  sessionRole?: string;
}) {
  const isOperator = (sessionRole ?? "").toUpperCase() === "OPERATOR";
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-zinc-950/50 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative z-10 flex h-full max-h-[85vh] w-full max-w-2xl flex-col bg-slate-50 shadow-2xl dark:border-white/10 dark:bg-[var(--color-background)] rounded-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
        
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400">
              <Factory className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-[var(--color-heading)] leading-tight">
                Üretimi Yönet
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {workOrder.workOrderNo} · Sipariş: <span className="font-mono">{workOrder.order.orderNo}</span>
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition dark:hover:bg-white/[0.05]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-xl">
            {workOrder.steps.map((step, idx) => (
              <StepCard
                key={step.id}
                step={step}
                machines={machines}
                employees={employees}
                isLast={idx === workOrder.steps.length - 1}
                isOperator={isOperator}
              />
            ))}
            {workOrder.steps.length === 0 && (
              <div className="text-center py-12">
                <p className="text-sm text-slate-500 dark:text-zinc-500">Bu iş emrine atanmış herhangi bir operasyon adımı bulunmuyor.</p>
              </div>
            )}
          </div>
        </div>
        
      </div>
    </div>,
    document.body
  );
}
