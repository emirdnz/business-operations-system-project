"use client";

import { useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { importExcel } from "./actions";
import { ERP_BTN_PRIMARY, ERP_FIELD } from "@/lib/ui-classes";

export default function ImportForm() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await importExcel(formData);
      if (res?.ok) setSuccess(res.message ?? "İçe aktarma tamamlandı.");
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <label className="text-xs font-medium text-slate-500 dark:text-[var(--color-text-muted)]">
        Veri Tipi
        <select name="type" defaultValue="customers" className={`mt-1 ${ERP_FIELD}`}>
          <option value="customers">Müşteriler</option>
          <option value="suppliers">Tedarikçiler</option>
          <option value="materials">Stok</option>
        </select>
      </label>
      <label className="sm:col-span-2 text-xs font-medium text-slate-500 dark:text-[var(--color-text-muted)]">
        Excel Dosyası (.xlsx)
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
        <button
          type="submit"
          disabled={pending}
          className={`${ERP_BTN_PRIMARY} gap-2 px-4 py-2 disabled:opacity-60`}
        >
          <Upload className="h-4 w-4" />
          {pending ? "İçe aktarılıyor..." : "İçe Aktar"}
        </button>
      </div>
    </form>
  );
}
