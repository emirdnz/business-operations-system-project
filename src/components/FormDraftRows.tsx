"use client";

import { useMemo, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { History, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { fmtDraftTime } from "@/lib/form-drafts";
import { FORM_DRAFTS, type FormDraftKind } from "@/lib/form-draft-kinds";

export default function FormDraftRows({
  kind,
  as = "tablo",
  colSpan = 8,
  hasRecords = true,
  emptyText = "",
}: {
  kind: FormDraftKind;
  as?: "tablo" | "liste";
  colSpan?: number;
  hasRecords?: boolean;
  emptyText?: string;
}) {
  const { store, param, discard, openPath, emptyTitle } = FORM_DRAFTS[kind];
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const snapshot = useSyncExternalStore(store.subscribe, store.snapshot, () => "");
  const drafts = useMemo(() => store.parse(snapshot), [store, snapshot]);

  if (drafts.length === 0) {
    return as === "tablo" && !hasRecords && emptyText ? (
      <tr>
        <td colSpan={colSpan} className="px-5 py-16 text-center text-slate-400">{emptyText}</td>
      </tr>
    ) : null;
  }

  const open = (id: string) => {
    if (openPath) {
      router.push(`${openPath}?${param}=${id}`);
      return;
    }
    const next = new URLSearchParams(searchParams.toString());
    next.set(param, id);
    router.push(`${pathname}?${next.toString()}`);
  };

  async function remove(id: string) {
    const ok = await confirm({ ...discard, tone: "danger" });
    if (ok) store.remove(id);
  }

  const badge = (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
      <History className="h-3 w-3" />
      Yarım
    </span>
  );

  const buttons = (id: string) => (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          open(id);
        }}
        className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-500/10 dark:text-amber-300"
      >
        Devam et
      </button>
      <button
        type="button"
        aria-label={discard.confirmLabel}
        title={discard.confirmLabel}
        onClick={(e) => {
          e.stopPropagation();
          void remove(id);
        }}
        className="rounded-lg border border-rose-500/40 p-1.5 text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  const rowCls =
    "cursor-pointer bg-amber-50/70 print:hidden transition hover:bg-amber-100/70 dark:bg-amber-500/[0.05] dark:hover:bg-amber-500/[0.10]";

  if (as === "liste") {
    return (
      <div className="mb-4 overflow-hidden rounded-xl border border-amber-500/30 print:hidden">
        {drafts.map((d) => (
          <div
            key={d.id}
            onClick={() => open(d.id)}
            title="Tıkla, kaldığın yerden devam et"
            className={`flex items-center justify-between gap-4 px-4 py-3 ${rowCls}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              {badge}
              <div className="min-w-0">
                {d.title?.trim() ? (
                  <p className="truncate font-medium text-slate-800 dark:text-neutral-200" title={d.title}>{d.title}</p>
                ) : (
                  <p className="truncate text-slate-400 dark:text-slate-500">{emptyTitle}</p>
                )}
                <p className="mt-0.5 truncate text-xs text-slate-400">Son kayıt: {fmtDraftTime(d.savedAt)}</p>
              </div>
            </div>
            {buttons(d.id)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {drafts.map((d) => (
        <tr key={d.id} onClick={() => open(d.id)} title="Tıkla, kaldığın yerden devam et" className={rowCls}>
          <td colSpan={Math.max(colSpan - 1, 1)} className="px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              {badge}
              <div className="min-w-0">
                {d.title?.trim() ? (
                  <p className="truncate font-medium text-slate-800 dark:text-neutral-200" title={d.title}>{d.title}</p>
                ) : (
                  <p className="truncate text-slate-400 dark:text-slate-500">{emptyTitle}</p>
                )}
                <p className="mt-0.5 truncate text-xs text-slate-400">Son kayıt: {fmtDraftTime(d.savedAt)}</p>
              </div>
            </div>
          </td>
          <td className="px-5 py-3 print:hidden">{buttons(d.id)}</td>
        </tr>
      ))}
    </>
  );
}
