"use client";

import { useState, useTransition } from "react";
import { Wrench, Plus, X } from "lucide-react";
import { REWORK_CAUSES } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { addReworkStep } from "./actions";

type Opt = { id: string; label: string };

const fieldCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

export default function ReworkPanel({
  workOrderId,
  machines,
  employees,
}: {
  workOrderId: string;
  machines: Opt[];
  employees: Opt[];
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [machineId, setMachineId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [cause, setCause] = useState("");
  const [note, setNote] = useState("");
  const [minutes, setMinutes] = useState("");

  function reset() {
    setName("");
    setMachineId("");
    setEmployeeId("");
    setCause("");
    setNote("");
    setMinutes("");
    setOpen(false);
  }

  function submit() {
    if (!name.trim()) return showToast("Operasyon adı zorunludur.", "error");
    if (!cause) return showToast("Olayın sebebini seçin.", "error");
    if (!note.trim()) return showToast("Ne olduğunu ve ne yapıldığını yazın.", "error");

    startTransition(async () => {
      const res = await addReworkStep(workOrderId, {
        name: name.trim(),
        machineId: machineId || null,
        employeeId: employeeId || null,
        cause,
        note: note.trim(),
        estimatedMinutes: minutes ? Number(minutes) : null,
      });
      if (!res.ok) return showToast(res.error ?? "Eklenemedi.", "error");
      showToast(`Düzeltme operasyonu eklendi: ${name.trim()}`, "success");
      reset();
    });
  }

  return (
    <section className="erp-card mt-6 rounded-2xl p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-zinc-100">
            <Wrench className="h-4 w-4 text-orange-500" />
            Üretim Olayı / Düzeltme Operasyonu
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
            Üretim sırasında oluşan istisnalar (makine sapması, operatör hatası, bozuk hammadde)
            ve bunlara yapılan plan dışı müdahaleler buradan kaydedilir. Örn. tezgahta sapan
            parçanın indekste düzeltilmesi. Planlı rotayı ve ilerleme çubuğunu etkilemez.
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Düzeltme Operasyonu Ekle
          </button>
        )}
      </div>

      {open && (
        <div className="mt-4 rounded-xl border-2 border-orange-300 bg-orange-50/50 p-4 dark:border-orange-500/30 dark:bg-orange-500/[0.07]">
          <div className="mb-3 flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-orange-900 dark:text-orange-300">
              Ne oldu, ne yapıldı?
            </p>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg p-1 text-orange-700/70 transition hover:bg-orange-100 dark:text-orange-400/70 dark:hover:bg-orange-500/10"
              aria-label="Vazgeç"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                Operasyon adı *
              </span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={fieldCls}
                placeholder="örn. İndekste yüzey düzeltme"
                autoFocus
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                Olay sebebi *
              </span>
              <select value={cause} onChange={(e) => setCause(e.target.value)} className={fieldCls}>
                <option value="">— Seçiniz —</option>
                {REWORK_CAUSES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                Tezgah / Makine
              </span>
              <select
                value={machineId}
                onChange={(e) => setMachineId(e.target.value)}
                className={fieldCls}
              >
                <option value="">— Seçiniz —</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                Yapan kişi
              </span>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className={fieldCls}
              >
                <option value="">— Seçiniz —</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                Tahmini süre (dk)
              </span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className={fieldCls}
                placeholder="örn. 90"
              />
            </label>

            <label className="block xl:col-span-1 sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                Açıklama *
              </span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={fieldCls}
                placeholder="örn. CNC'de çap sapması oldu, indekste düzeltildi"
              />
            </label>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={reset}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-white/[0.06]"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              <Wrench className="h-4 w-4" />
              {pending ? "Kaydediliyor…" : "Operasyonu Kaydet"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
