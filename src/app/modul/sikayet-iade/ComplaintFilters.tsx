"use client";

import { Search } from "lucide-react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { ERP_FIELD } from "@/lib/ui-classes";

export default function ComplaintFilters({
  defaultQuery,
  defaultFrom,
  defaultTo,
}: {
  defaultQuery: string;
  defaultFrom: string;
  defaultTo: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [term, setTerm] = useState(defaultQuery);
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const pushParams = (next: { q?: string; from?: string; to?: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.replace(`${pathname}?${params.toString()}`);
  };

  const handleSearch = (value: string) => {
    setTerm(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => pushParams({ q: value }), 300);
  };

  const hasFilter = Boolean(term || from || to);
  const inputCls = `mt-1 ${ERP_FIELD}`;

  return (
    <div className="erp-card rounded-2xl p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 sm:col-span-2">
          Ara
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-neutral-500" />
            <input
              type="text"
              value={term}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Müşteri, sipariş no veya şikayet nedeni ara..."
              className={`${ERP_FIELD} pl-9`}
            />
          </div>
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
          Başlangıç
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              pushParams({ from: e.target.value });
            }}
            className={inputCls}
          />
        </label>

        <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
          Bitiş
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              pushParams({ to: e.target.value });
            }}
            className={inputCls}
          />
        </label>
      </div>

      {hasFilter && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setTerm("");
              setFrom("");
              setTo("");
              if (timerRef.current) clearTimeout(timerRef.current);
              pushParams({ q: "", from: "", to: "" });
            }}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-white/[0.06]"
          >
            Temizle
          </button>
        </div>
      )}
    </div>
  );
}
