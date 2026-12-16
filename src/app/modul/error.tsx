"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ModulError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[modul]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[40vh] max-w-lg flex-col items-center justify-center px-6 py-12 text-center">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-[var(--color-heading)]">
        Modül şu an kullanılamıyor
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[var(--color-text)]">
        Sunucumuzda teknik arıza oluştu. Lütfen yetkililere bildiriniz.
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
          className="erp-btn-secondary"
        >
          Ana Sayfa
        </Link>
      </div>
    </div>
  );
}
