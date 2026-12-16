"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useRouter, usePathname } from "next/navigation";
import { History, Trash2, UserRound } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import HoverInfo from "@/components/HoverInfo";
import { creatorDisplayName } from "@/lib/creator";
import { orderSource, orderPriority } from "@/lib/constants";
import { quoteLineTotal, fmtQuoteMoney } from "@/lib/quote-calc";
import { PARTY_BADGE } from "@/lib/quote-party";
import { Badge } from "@/components/Badge";
import {
  draftsSnapshot,
  parseDrafts,
  subscribeDrafts,
  deleteDraft,
  fmtDraftTime,
} from "./quote-drafts";

const MAX_LIST = 15;

const TD = "whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]";

export default function DraftRows({ hasQuotes }: { hasQuotes: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const confirm = useConfirm();
  const snapshot = useSyncExternalStore(subscribeDrafts, draftsSnapshot, () => "");
  const drafts = useMemo(() => parseDrafts(snapshot), [snapshot]);

  if (drafts.length === 0) {
    return hasQuotes ? null : (
      <tr>
        <td colSpan={7} className="px-5 py-16 text-center text-slate-400">Henüz teklif yok.</td>
      </tr>
    );
  }

  const open = (id: string) => router.push(`${pathname}?taslak=${encodeURIComponent(id)}`);

  async function remove(id: string) {
    const ok = await confirm({
      title: "Yarım teklif silinsin mi?",
      message: "Bu yarım teklifteki bütün bilgiler silinir ve tablodan kalkar. Bu işlem geri alınamaz.",
      confirmLabel: "Yarım teklifi sil",
      tone: "danger",
    });
    if (ok) deleteDraft(id);
  }

  return (
    <>
      {drafts.map((d) => {
        const total = d.rows.reduce((s, r) => s + quoteLineTotal(r.quantity, r.unitPrice), 0);
        const descs = d.rows.map((r) => r.description?.trim() || r.productCode?.trim() || "İsimsiz kalem");
        const firstDesc = d.rows.length > 1 || descs[0] !== "İsimsiz kalem" ? descs[0] : undefined;
        const creator = creatorDisplayName(d.createdByName);
        const src = orderSource(d.source || "MANUEL");
        const pri = orderPriority(d.priority || "NORMAL");
        const badge = d.partyType ? PARTY_BADGE[d.partyType] : null;
        return (
          <tr
            key={d.id}
            onClick={() => open(d.id)}
            title="Tıkla, kaldığın yerden devam et"
            className="cursor-pointer bg-amber-50/70 align-middle transition hover:bg-amber-100/70 dark:bg-amber-500/[0.05] dark:hover:bg-amber-500/[0.10]"
          >
            <td className={TD}>
              <div className="flex flex-col items-center justify-center gap-0.5">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    <History className="h-3 w-3" />
                    Yarım
                  </span>
                  <span onClick={(e) => e.stopPropagation()}>
                    <HoverInfo
                      side="bottom"
                      align="start"
                      icon={
                        <UserRound
                          aria-label={creator ? `${creator} oluşturdu` : "Oluşturan kaydı yok"}
                          className="h-3.5 w-3.5 text-slate-400 transition hover:text-sky-600 dark:text-zinc-500 dark:hover:text-sky-400"
                        />
                      }
                    >
                      <span className="mb-1 block font-semibold text-white">
                        {creator ? `${creator} oluşturdu` : "Oluşturan kaydı yok"}
                      </span>
                      {d.createdAt && <span className="block text-white/70">Başladı: {fmtDraftTime(d.createdAt)}</span>}
                      <span className="block text-white/70">Son kayıt: {fmtDraftTime(d.savedAt)}</span>
                      <span className="mt-1 block text-white/50">Henüz kaydedilmedi — numara kayıtta verilir</span>
                    </HoverInfo>
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-100/35">no kayıtta verilir</span>
              </div>
            </td>
            <td className={TD}>
              {d.partyName ? (
                <div className="flex items-center justify-center gap-1.5">
                  {badge && (
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  )}
                  <span className="max-w-[180px] truncate text-[13px] font-semibold text-slate-900 dark:text-zinc-100" title={d.partyName}>
                    {d.partyName}
                  </span>
                </div>
              ) : (
                <span className="text-[12px] text-slate-400 dark:text-zinc-100/35">Cari seçilmedi</span>
              )}
            </td>
            <td className={`${TD} text-slate-500`}>
              <div className="flex flex-col items-center justify-center">
                <span>{d.rows.length}</span>
                {firstDesc && (
                  <span className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-zinc-100/35">
                    <span className="max-w-[140px] truncate" title={firstDesc}>{firstDesc}</span>
                    {descs.length > 1 && (
                      <span onClick={(e) => e.stopPropagation()}>
                        <HoverInfo
                          side="bottom"
                          icon={
                            <span className="whitespace-nowrap rounded bg-slate-100 px-1 py-px text-[10px] font-semibold text-slate-500 transition hover:text-sky-600 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-sky-400">
                              +{descs.length - 1}
                            </span>
                          }
                        >
                          <span className="mb-1.5 block font-semibold text-white">{d.rows.length} kalem</span>
                          {descs.slice(0, MAX_LIST).map((t, ix) => (
                            <span key={ix} className="mb-0.5 block text-white/80 last:mb-0">
                              {ix + 1}. {t}
                            </span>
                          ))}
                          {descs.length > MAX_LIST && (
                            <span className="mt-1 block text-white/50">… ve {descs.length - MAX_LIST} kalem daha</span>
                          )}
                        </HoverInfo>
                      </span>
                    )}
                  </span>
                )}
              </div>
            </td>
            <td className={TD}>
              <div className="flex flex-col items-center justify-center gap-1">
                <Badge className={src.badge}>{src.label}</Badge>
                <span className="text-[11px] text-slate-400 dark:text-zinc-100/35">{pri.label}</span>
              </div>
            </td>
            <td className={TD}>
              <p className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                {total > 0 ? fmtQuoteMoney(total, d.currency || "TRY") : "—"}
              </p>
            </td>
            <td className={TD}>
              <p className="text-[12px] font-medium text-slate-800 dark:text-zinc-100">Son kayıt: {fmtDraftTime(d.savedAt)}</p>
              {d.createdAt && d.createdAt.slice(0, 16) !== d.savedAt.slice(0, 16) && (
                <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-100/35">Başladı: {fmtDraftTime(d.createdAt)}</p>
              )}
            </td>
            <td className={TD}>
              <div className="flex items-center justify-center gap-2">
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
                <button
                  type="button"
                  aria-label="Yarım teklifi sil"
                  title="Yarım teklifi sil"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(d.id);
                  }}
                  className="rounded-lg border border-rose-500/40 p-1.5 text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </td>
          </tr>
        );
      })}
    </>
  );
}
