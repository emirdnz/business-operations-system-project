"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

export default function FinansTabs() {
  const sp = useSearchParams();
  const tab = sp.get("tab") ?? "genel";

  const tabs = [
    { id: "genel", label: "Genel Bakış" },
    { id: "banka", label: "Banka & Kasa" },
    { id: "vade", label: "Vade Takibi" },
    { id: "cari", label: "Cari Bakiyeler" },
  ];

  return (
    <div className="mb-6 flex max-w-2xl space-x-1 rounded-xl erp-inset p-1">
      {tabs.map((t) => {
        const isActive = tab === t.id;
        return (
          <Link
            key={t.id}
            href={`/modul/finans?tab=${t.id}`}
            className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium transition-all ${
              isActive
                ? "bg-white text-slate-900 shadow-sm dark:bg-[var(--color-panel)] dark:text-[var(--color-heading)]"
                : "text-slate-600 hover:bg-white/50 hover:text-slate-900 dark:text-[var(--color-text-muted)] dark:hover:bg-[var(--color-panel)]/50 dark:hover:text-[var(--color-heading)]"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
