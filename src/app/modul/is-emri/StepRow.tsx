"use client";

import { useState, useTransition } from "react";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";
import { Check, Save, Flag, X, Wrench, Send } from "lucide-react";
import { STEP_STATUS, stepStatus, reworkCause } from "@/lib/constants";
import { durationFromMinutes, formatDurationMinutes } from "@/lib/duration";
import type { DurationUnit } from "@/lib/duration";
import DurationInput from "@/components/DurationInput";
import { useToast } from "@/components/ToastProvider";
import { Badge } from "@/components/Badge";
import { updateStep } from "./actions";

type Opt = { id: string; label: string };

type StepData = {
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
  isRework?: boolean;
  reworkCause?: string | null;
  reworkNote?: string | null;
};

const selectCls =
  "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition disabled:cursor-not-allowed disabled:opacity-60";

const CHIEF_ROLES = ["ADMIN", "YONETIM", "URETIM_SEFI"];

export default function StepRow({
  step,
  machines,
  employees,
  sessionRole,
}: {
  step: StepData;
  machines: Opt[];
  employees: Opt[];
  sessionRole?: string;
}) {
  const { showToast } = useToast();
  const initialEst = durationFromMinutes(step.estimatedMinutes);
  const initialAct = durationFromMinutes(
    step.actualMinutes,
    (step.durationUnit as DurationUnit | undefined) ?? undefined,
  );

  const isChief = CHIEF_ROLES.includes((sessionRole ?? "").toUpperCase());

  const [machineId, setMachineId] = useState(step.machineId ?? "");
  const [employeeId, setEmployeeId] = useState(step.employeeId ?? "");
  const [estValue, setEstValue] = useState<number | null>(initialEst.value);
  const [estUnit, setEstUnit] = useState<DurationUnit>(initialEst.unit);
  const [actValue, setActValue] = useState<number | null>(initialAct.value);
  const [actUnit, setActUnit] = useState<DurationUnit>(initialAct.unit);
  const [delayReason, setDelayReason] = useState(step.delayReason ?? "");
  const [status, setStatus] = useState(step.status);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [producedQty, setProducedQty] = useState<string>("");
  const [scrapQty, setScrapQty] = useState<string>("");

  const st = stepStatus(status);
  const statusOptions = isChief
    ? STEP_STATUS
    : STEP_STATUS.filter((s) => s.value !== "TAMAMLANDI");

  const toMinutes = (v: number | null, u: DurationUnit) =>
    v == null ? null : u === "SAAT" ? v * 60 : u === "GUN" ? v * 60 * 24 : v;
  const isOverrun = (() => {
    const est = toMinutes(estValue, estUnit);
    const act = toMinutes(actValue, actUnit);
    return est != null && act != null && act > est;
  })();

  function save() {
    setSaved(false);
    if ((status === "TAMAMLANDI" || status === "ONAY_BEKLIYOR") && isOverrun && !delayReason) {
      showToast("Gerçekleşen süre tahmini aştı — gecikme sebebi zorunlu.", "error");
      return;
    }
    if (status === "TAMAMLANDI" && step.status !== "TAMAMLANDI") {
      setConfirmFinish(true);
      return;
    }
    commit(status);
  }

  function sendToChief() {
    if (actValue == null || actValue <= 0) {
      showToast("Şefe göndermeden önce harcanan süreyi girin.", "error");
      return;
    }
    if (isOverrun && !delayReason) {
      showToast("Gerçekleşen süre tahmini aştı — gecikme sebebi zorunlu.", "error");
      return;
    }
    commit("ONAY_BEKLIYOR");
  }

  function finishProduction() {
    const produced = Number(producedQty);
    if (!(produced > 0)) {
      showToast("Üretilen adet girilmeden üretim bitirilemez.", "error");
      return;
    }
    const scrap = scrapQty === "" ? 0 : Number(scrapQty);
    if (scrap < 0 || Number.isNaN(scrap)) {
      showToast("Fire adedi geçersiz.", "error");
      return;
    }
    commit("TAMAMLANDI", produced, scrap);
  }

  function commit(nextStatus: string, produced?: number, scrap?: number) {
    startTransition(async () => {
      const res = await updateStep(step.id, {
        machineId: machineId || null,
        employeeId: employeeId || null,
        estimatedMinutes: estValue,
        estimatedUnit: estUnit,
        actualMinutes: actValue,
        actualUnit: actUnit,
        delayReason: delayReason || null,
        status: nextStatus,
        producedQty: produced ?? null,
        scrapQty: scrap ?? null,
      });
      if (res && "ok" in res && res.ok === false) {
        showToast((res as { error?: string }).error ?? "Kayıt başarısız.", "error");
        return;
      }
      setConfirmFinish(false);
      setStatus(nextStatus);
      setSaved(true);
      showToast(
        nextStatus === "TAMAMLANDI" && produced != null
          ? `${step.name} üretimi bitirildi — ${produced.toLocaleString("tr-TR")} adet${scrap ? `, ${scrap.toLocaleString("tr-TR")} fire` : ""}`
          : `${step.name} adımı kaydedildi`,
        "success",
      );
      setTimeout(() => setSaved(false), 2000);
    });
  }

  return (
    <article
      className={`erp-card rounded-2xl p-4 md:p-5 transition hover:shadow-sm ${
        step.isRework ? "border-l-4 border-l-orange-400 dark:border-l-orange-500/60" : ""
      }`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
              step.isRework
                ? "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
                : "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
            }`}
          >
            {step.isRework ? <Wrench className="h-4 w-4" /> : step.sequence}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-zinc-100">{step.name}</h3>
              <Badge className={st.badge}>{st.label}</Badge>
              {step.isRework && (
                <Badge className="bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                  Plan dışı düzeltme
                </Badge>
              )}
            </div>
            {step.isRework && step.reworkNote && (
              <p className="mt-1 text-xs leading-snug text-orange-700/90 dark:text-orange-400/80">
                {reworkCause(step.reworkCause ?? "")?.label ?? step.reworkCause} — {step.reworkNote}
              </p>
            )}
            {(step.estimatedMinutes || step.actualMinutes) && (
              <p className="mt-1 text-xs text-slate-500">
                Kayıtlı: {formatDurationMinutes(step.estimatedMinutes)} tahmini
                {step.actualMinutes ? ` · ${formatDurationMinutes(step.actualMinutes)} gerçek` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {step.status !== "TAMAMLANDI" && isChief && !confirmFinish && (
            <button
              type="button"
              onClick={() => setConfirmFinish(true)}
              disabled={pending}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <Flag className="h-4 w-4" />
              {step.status === "ONAY_BEKLIYOR" ? "Onayla ve Bitir" : "Üretimi Bitir"}
            </button>
          )}
          {isChief ? (
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                saved ? "bg-emerald-600 text-white" : "erp-btn-primary"
              }`}
            >
              {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {pending ? "Kaydediliyor…" : saved ? "Kaydedildi" : "Kaydet"}
            </button>
          ) : (
            <button
              type="button"
              onClick={sendToChief}
              disabled={pending || status === "TAMAMLANDI" || status === "ONAY_BEKLIYOR"}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {pending ? "Gönderiliyor…" : status === "ONAY_BEKLIYOR" ? "Şef onayında" : "Şefe Gönder"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">Makine</span>
          <select value={machineId} onChange={(e) => setMachineId(e.target.value)} className={selectCls} disabled={!isChief}>
            <option value="">— Seçiniz —</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">Operatör</span>
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={selectCls} disabled={!isChief}>
            <option value="">— Seçiniz —</option>
            {employees.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">Durum</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls} disabled={!isChief}>
            {statusOptions.map((s) => (
              <option key={s.value} value={s.value}>{s.value === "ONAY_BEKLIYOR" && !isChief ? "Şefe Gönder (Onaya)" : s.label}</option>
            ))}
            {!isChief && status === "TAMAMLANDI" && <option value="TAMAMLANDI">Tamamlandı</option>}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">Tahmini Süre</span>
          <DurationInput
            value={estValue}
            unit={estUnit}
            onChange={(v, u) => {
              setEstValue(v);
              setEstUnit(u);
            }}
            disabled={!isChief}
            className="max-w-none"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">Gerçek Süre</span>
          <DurationInput
            value={actValue}
            unit={actUnit}
            onChange={(v, u) => {
              setActValue(v);
              setActUnit(u);
            }}
            className="max-w-none"
          />
        </label>

        <label className="block">
          <span className={`mb-1.5 block text-xs font-medium uppercase tracking-wide ${isOverrun ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`}>
            Gecikme Sebebi {isOverrun ? "— zorunlu *" : "(süre aşımında zorunlu)"}
          </span>
          <select
            value={delayReason}
            onChange={(e) => setDelayReason(e.target.value)}
            className={`${selectCls} ${isOverrun && !delayReason ? "border-rose-400 ring-2 ring-rose-500/20" : ""}`}
          >
            <option value="">— Yok —</option>
            <option value="ARIZA">Makine Arızası</option>
            <option value="USTA_YOK">Usta / Personel Yokluğu</option>
            <option value="HAMMADDE_YOK">Hammadde / Malzeme Eksik</option>
            <option value="TAKIM_KIRILDI">Takım Kırılması / Sarf Eksik</option>
            <option value="DIGER">Diğer</option>
          </select>
        </label>
      </div>

      {confirmFinish && (
        <div className="mt-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/[0.07]">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
                Üretim bitirilsin mi?
              </h4>
              <p className="mt-0.5 text-xs leading-relaxed text-emerald-800/80 dark:text-emerald-400/70">
                Onaylarsan <strong className="font-semibold">{step.name}</strong> adımı kapanır ve
                ilerleme çubuğu dolar. Bu operasyondan çıkan adedi gir.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmFinish(false)}
              className="shrink-0 rounded-lg p-1.5 text-emerald-700/70 transition hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-400/70 dark:hover:bg-emerald-500/10"
              aria-label="Vazgeç"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-emerald-900/70 dark:text-emerald-300/70">
                Üretilen Adet *
              </span>
              <FormattedNumberInput
                maxVal={1000000}
                value={Number(producedQty) || 0}
                onChange={(n: number) => setProducedQty(n ? String(n) : "")}
                className={selectCls}
                placeholder="örn. 500"
                autoFocus
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-emerald-900/70 dark:text-emerald-300/70">
                Fire Adedi
              </span>
              <FormattedNumberInput
                maxVal={1000000}
                value={Number(scrapQty) || 0}
                onChange={(n: number) => setScrapQty(n ? String(n) : "")}
                className={selectCls}
                placeholder="0"
              />
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={finishProduction}
                disabled={pending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <Flag className="h-4 w-4" />
                {pending ? "Bitiriliyor…" : "Üretimi Bitir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
