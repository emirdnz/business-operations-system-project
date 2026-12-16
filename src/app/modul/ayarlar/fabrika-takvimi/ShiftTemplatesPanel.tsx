"use client";

import { useState, useTransition } from "react";
import { Plus, Save, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { saveShiftTemplate, toggleShiftSchedule, deactivateShiftTemplate } from "./actions";

const DAY_LABELS = ["", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

type Template = {
  id: string;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  grossMinutes: number;
  netMinutes: number;
  sortOrder: number;
  breaks: { durationMinutes: number }[];
};

type Schedule = { dayOfWeek: number; shiftTemplateId: string; isWorkingDay: boolean };

export default function ShiftTemplatesPanel({
  templates,
  schedules,
}: {
  templates: Template[];
  schedules: Schedule[];
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const [showNew, setShowNew] = useState(false);

  function submitTemplate(e: React.FormEvent<HTMLFormElement>, id?: string) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (id) fd.set("id", id);
    startTransition(async () => {
      const res = await saveShiftTemplate(fd);
      if (res.ok) {
        showToast(id ? "Vardiya güncellendi." : "Yeni vardiya eklendi.", "success");
        setShowNew(false);
      } else {
        showToast(res.error ?? "Hata", "error");
      }
    });
  }

  function toggleDay(templateId: string, dayOfWeek: number, current: boolean) {
    startTransition(async () => {
      await toggleShiftSchedule(templateId, dayOfWeek, !current);
    });
  }

  async function deactivate(id: string) {
    if (!(await confirm({ title: "Vardiya pasife alınsın mı?", message: "Yeni planlarda seçilemez; eski kayıtlar durur.", confirmLabel: "Pasife Al", cancelLabel: "Vazgeç", tone: "warning" }))) return;
    startTransition(async () => {
      await deactivateShiftTemplate(id);
      showToast("Vardiya pasife alındı.", "success");
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">Vardiya Şablonları</h2>
          <p className="text-sm text-slate-500">Tek, çift veya 7/24 vardiya düzenini buradan yönetin.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="erp-btn-secondary inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" /> Yeni Vardiya
        </button>
      </div>

      {showNew && (
        <form onSubmit={(e) => submitTemplate(e)} className="erp-card rounded-2xl border-2 border-dashed border-sky-200 p-5 dark:border-sky-500/30">
          <h3 className="mb-4 font-medium text-slate-700">Yeni Vardiya Şablonu</h3>
          <TemplateFields breakMinutes={60} />
          <button type="submit" disabled={pending} className="erp-btn-primary mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Oluştur
          </button>
        </form>
      )}

      {templates.map((t) => {
        const breakMin = t.breaks.reduce((s, b) => s + b.durationMinutes, 0);
        return (
          <form key={t.id} onSubmit={(e) => submitTemplate(e, t.id)} className="erp-card rounded-2xl p-5">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-zinc-100">{t.name}</h3>
                <p className="text-xs text-slate-500">
                  {t.code} · Brüt {t.grossMinutes} dk · Net {t.netMinutes} dk
                </p>
              </div>
              {t.code !== "GUNDUZ" && (
                <button type="button" onClick={() => deactivate(t.id)} className="text-rose-500 hover:text-rose-700">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <TemplateFields
              code={t.code}
              name={t.name}
              startTime={t.startTime}
              endTime={t.endTime}
              crossesMidnight={t.crossesMidnight}
              sortOrder={t.sortOrder}
              breakMinutes={breakMin}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((dow) => {
                const sch = schedules.find((s) => s.shiftTemplateId === t.id && s.dayOfWeek === dow);
                const active = sch?.isWorkingDay ?? false;
                return (
                  <button
                    key={dow}
                    type="button"
                    onClick={() => toggleDay(t.id, dow, active)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-400 dark:bg-white/5"
                    }`}
                  >
                    {DAY_LABELS[dow]}
                  </button>
                );
              })}
            </div>
            <button type="submit" disabled={pending} className="erp-btn-primary mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm">
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Güncelle
            </button>
          </form>
        );
      })}
    </div>
  );
}

function TemplateFields({
  code = "",
  name = "",
  startTime = "08:00",
  endTime = "18:00",
  crossesMidnight = false,
  sortOrder = 0,
  breakMinutes = 60,
}: {
  code?: string;
  name?: string;
  startTime?: string;
  endTime?: string;
  crossesMidnight?: boolean;
  sortOrder?: number;
  breakMinutes?: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div>
        <label className="mb-1 block text-xs text-slate-500">Kod</label>
        <input name="code" defaultValue={code} required className="erp-field w-full rounded-lg px-2 py-1.5 text-sm" />
      </div>
      <div className="col-span-2">
        <label className="mb-1 block text-xs text-slate-500">Ad</label>
        <input name="name" defaultValue={name} required className="erp-field w-full rounded-lg px-2 py-1.5 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs text-slate-500">Sıra</label>
        <input name="sortOrder" type="number" defaultValue={sortOrder} className="erp-field w-full rounded-lg px-2 py-1.5 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs text-slate-500">Başlangıç</label>
        <input name="startTime" type="time" defaultValue={startTime} required className="erp-field w-full rounded-lg px-2 py-1.5 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs text-slate-500">Bitiş</label>
        <input name="endTime" type="time" defaultValue={endTime} required className="erp-field w-full rounded-lg px-2 py-1.5 text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-xs text-slate-500">Mola (dk)</label>
        <input name="breakMinutes" type="number" defaultValue={breakMinutes} className="erp-field w-full rounded-lg px-2 py-1.5 text-sm" />
      </div>
      <label className="flex items-end gap-2 pb-1 text-sm">
        <input type="checkbox" name="crossesMidnight" defaultChecked={crossesMidnight} />
        Gece yarısı geçer
      </label>
    </div>
  );
}
