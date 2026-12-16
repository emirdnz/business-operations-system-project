"use client";

import { History, Trash2 } from "lucide-react";
import { fmtDraftTime } from "@/lib/form-drafts";
import { FORM_DRAFTS, type FormDraftKind } from "@/lib/form-draft-kinds";

export function FormDraftBanner({
  kind,
  info,
  onDiscard,
}: {
  kind: FormDraftKind;
  info: { savedAt: string } | null;
  onDiscard: () => void;
}) {
  if (!info) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/[0.06] px-4 py-2.5 text-sm sm:col-span-2">
      <p className="flex items-center gap-2 text-[var(--color-text-secondary)]">
        <History className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>Kaldığın yerden devam ediyorsun · son kayıt {fmtDraftTime(info.savedAt)}</span>
      </p>
      <button
        type="button"
        onClick={onDiscard}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
        {FORM_DRAFTS[kind].discard.confirmLabel}
      </button>
    </div>
  );
}

export function FormDraftHint({ warn, page = false }: { warn: boolean; page?: boolean }) {
  return (
    <span className={`text-xs ${warn ? "font-semibold text-rose-600 dark:text-rose-400" : "text-[var(--color-text-muted)]"}`}>
      {warn
        ? "Taslak kaydedilemiyor (tarayıcı izin vermiyor) — kapatırsan bilgiler kaybolur."
        : page
          ? "Sayfadan çıksan da listede “Yarım” olarak durur (bu bilgisayarda)."
          : "Kapatsan da listede “Yarım” olarak durur (bu bilgisayarda)."}
    </span>
  );
}
