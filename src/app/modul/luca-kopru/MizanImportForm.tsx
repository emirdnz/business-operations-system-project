"use client";

import { useState, useTransition } from "react";
import { Scale } from "lucide-react";
import { mizanAcilisiAktar } from "./mizan-actions";
import { ERP_BTN_PRIMARY, ERP_FIELD } from "@/lib/ui-classes";

export default function MizanImportForm() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const yilBasi = `${new Date().getFullYear()}-01-01`;

  function gonder(formData: FormData) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await mizanAcilisiAktar(formData);
      if (res.ok) setSuccess(res.message);
      else setError(res.error);
    });
  }

  return (
    <form action={gonder} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <p className="sm:col-span-3 text-sm text-slate-500 dark:text-[var(--color-text-muted)]">
        Eski programdaki mizanın bakiyeleri seçilen tarihte tek açılış fişi olur. Luca&apos;nın .xls dosyasını Excel&apos;de
        açıp .xlsx olarak kaydedin. Mizan dengeli değilse hiçbir şey yazılmaz.
      </p>
      <label className="text-xs font-medium text-slate-500 dark:text-[var(--color-text-muted)]">
        Açılış tarihi
        <input name="tarih" type="date" defaultValue={yilBasi} required className={`mt-1 ${ERP_FIELD}`} />
      </label>
      <label className="sm:col-span-2 text-xs font-medium text-slate-500 dark:text-[var(--color-text-muted)]">
        Mizan (.xlsx)
        <input
          name="file"
          type="file"
          accept=".xlsx"
          required
          className={`${ERP_FIELD} mt-1 file:mr-3 file:rounded-md file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-sky-700 hover:file:bg-sky-100 dark:file:bg-sky-500/20 dark:file:text-sky-400 dark:hover:file:bg-sky-500/30`}
        />
      </label>

      {error && (
        <p className="sm:col-span-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">{error}</p>
      )}
      {success && (
        <p className="sm:col-span-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">{success}</p>
      )}

      <div className="sm:col-span-3">
        <button type="submit" disabled={pending} className={`${ERP_BTN_PRIMARY} gap-2 px-4 py-2 disabled:opacity-60`}>
          <Scale className="h-4 w-4" />
          {pending ? "Aktarılıyor..." : "Açılış Fişini Kes"}
        </button>
      </div>
    </form>
  );
}
