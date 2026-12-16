"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
}

export function Pagination({ page, totalPages, total, limit }: PaginationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function buildHref(targetPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(targetPage));
    return `${pathname}?${params.toString()}`;
  }

  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(totalPages, page + 2);
  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
      <p className="text-xs text-slate-500 dark:text-zinc-400">
        <span className="font-medium text-slate-700 dark:text-zinc-200">{start}–{end}</span>
        {" "}/ {total} kayıt
      </p>

      <nav className="flex items-center gap-1">
        {page > 2 && (
          <Link
            href={buildHref(1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            title="İlk sayfa"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Link>
        )}

        {page > 1 && (
          <Link
            href={buildHref(page - 1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            title="Önceki sayfa"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
        )}

        {pages.map((p) => (
          <Link
            key={p}
            href={buildHref(p)}
            className={`flex h-8 min-w-[2rem] items-center justify-center rounded-lg px-2 text-xs font-medium transition ${
              p === page
                ? "bg-sky-600 text-white shadow-sm shadow-sky-500/25"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            }`}
          >
            {p}
          </Link>
        ))}

        {page < totalPages && (
          <Link
            href={buildHref(page + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            title="Sonraki sayfa"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}

        {page < totalPages - 1 && (
          <Link
            href={buildHref(totalPages)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.06] dark:hover:text-zinc-200"
            title="Son sayfa"
          >
            <ChevronsRight className="h-4 w-4" />
          </Link>
        )}
      </nav>
    </div>
  );
}
