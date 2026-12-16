"use client";

import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6 md:p-10">
      <div className="max-w-lg w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)]">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-[var(--color-heading)]">Bir hata oluştu</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-[var(--color-text)] break-words">
          {error.message || "Beklenmeyen bir sistem hatası meydana geldi."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-sky-700"
          >
            Tekrar Dene
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[var(--color-panel-border)] dark:text-[var(--color-text)]"
          >
            Ana Sayfa
          </Link>
        </div>
      </div>
    </div>
  );
}
