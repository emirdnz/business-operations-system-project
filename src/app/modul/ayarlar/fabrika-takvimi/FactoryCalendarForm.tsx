"use client";

import { useTransition } from "react";
import { Save, Loader2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { updateFactoryCalendar } from "./actions";

export default function FactoryCalendarForm({
  calendar,
}: {
  calendar: { timezone: string; saturdayWorking: boolean; sundayWorking: boolean };
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await updateFactoryCalendar(fd);
      showToast("Fabrika takvimi güncellendi.", "success");
    });
  }

  return (
    <form onSubmit={submit} className="erp-card rounded-2xl p-6 space-y-4">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">Fabrika Takvimi</h2>
      <p className="text-sm text-slate-500">Pazar ve resmi tatiller varsayılan kapalıdır. Cumartesi esnek çalışma buradan yönetilir.</p>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-300">Saat Dilimi</label>
        <input
          name="timezone"
          defaultValue={calendar.timezone}
          className="erp-field w-full max-w-xs rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300">
        <input type="checkbox" name="saturdayWorking" defaultChecked={calendar.saturdayWorking} className="rounded" />
        Cumartesi çalışılsın
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300">
        <input type="checkbox" name="sundayWorking" defaultChecked={calendar.sundayWorking} className="rounded" />
        Pazar çalışılsın (istisnai — normalde kapalı)
      </label>

      <button
        type="submit"
        disabled={pending}
        className="erp-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Kaydet
      </button>
    </form>
  );
}
