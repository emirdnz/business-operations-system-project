"use client";

import { useMemo, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { History, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { fmtDraftTime } from "@/lib/form-drafts";
import { CRM_DRAFTS, type CrmKind } from "./crm-drafts";

export default function CrmDraftRows({
  kind,
  hasRecords,
  emptyText,
}: {
  kind: CrmKind;
  hasRecords: boolean;
  emptyText: string;
}) {
  const { store, param, discard } = CRM_DRAFTS[kind];
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const snapshot = useSyncExternalStore(store.subscribe, store.snapshot, () => "");
  const drafts = useMemo(() => store.parse(snapshot), [store, snapshot]);

  if (drafts.length === 0) {
    return hasRecords ? null : (
      <tr>
        <td colSpan={10} className="px-4 py-8 text-center text-slate-400">{emptyText}</td>
      </tr>
    );
  }

  const open = (id: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set(param, id);
    router.push(`${pathname}?${next.toString()}`);
  };

  async function remove(id: string) {
    const ok = await confirm({ ...discard, tone: "danger" });
    if (ok) store.remove(id);
  }

  return (
    <>
      {drafts.map((d) => (
        <tr
          key={d.id}
          onClick={() => open(d.id)}
          title="Tıkla, kaldığın yerden devam et"
          className="cursor-pointer bg-amber-50/70 print:hidden transition hover:bg-amber-100/70 dark:bg-amber-500/[0.05] dark:hover:bg-amber-500/[0.10]"
        >
          <td className="px-6 py-4 whitespace-nowrap">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
              <History className="h-3 w-3" />
              Yarım
            </span>
          </td>
          <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400 dark:text-slate-500">—</td>
          <td className="px-6 py-4 max-w-0">
            {d.companyName?.trim() ? (
              <p className="truncate font-medium text-slate-800 dark:text-neutral-200" title={d.companyName}>
                {d.companyName}
              </p>
            ) : (
              <p className="truncate text-slate-400 dark:text-slate-500">Firma adı yazılmadı</p>
            )}
            <p className="mt-0.5 truncate text-xs text-slate-400">Son kayıt: {fmtDraftTime(d.savedAt)}</p>
          </td>
          <td className="px-6 py-4" colSpan={5} />
          <td className="px-6 py-4 whitespace-nowrap">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                open(d.id);
              }}
              className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-500/10 dark:text-amber-300"
            >
              Devam et
            </button>
          </td>
          <td className="px-6 py-4 whitespace-nowrap print:hidden">
            <button
              type="button"
              aria-label={discard.confirmLabel}
              title={discard.confirmLabel}
              onClick={(e) => {
                e.stopPropagation();
                void remove(d.id);
              }}
              className="rounded-lg border border-rose-500/40 p-1.5 text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </td>
        </tr>
      ))}
    </>
  );
}
