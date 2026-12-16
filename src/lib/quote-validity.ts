export type ValidityTone = "expired" | "soon" | "ok";

export type ValidityState = {
  tone: ValidityTone;
  days: number;
  label: string;
  badgeClass: string;
};

const SOON_THRESHOLD_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function quoteValidityState(
  validUntil: Date | string | null | undefined,
  now: Date = new Date(),
): ValidityState | null {
  if (!validUntil) return null;
  const end = validUntil instanceof Date ? validUntil : new Date(validUntil);
  if (Number.isNaN(end.getTime())) return null;

  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const nowDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((endDay - nowDay) / MS_PER_DAY);

  if (days < 0) {
    return {
      tone: "expired",
      days,
      label: `Süresi doldu (${Math.abs(days)} gün önce)`,
      badgeClass:
        "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    };
  }
  if (days === 0) {
    return {
      tone: "soon",
      days,
      label: "Bugün son gün",
      badgeClass:
        "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    };
  }
  if (days <= SOON_THRESHOLD_DAYS) {
    return {
      tone: "soon",
      days,
      label: `${days} gün kaldı`,
      badgeClass:
        "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    };
  }
  return {
    tone: "ok",
    days,
    label: `${days} gün geçerli`,
    badgeClass:
      "bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-zinc-300",
  };
}

export function countExpiringQuotes(
  quotes: { validUntil: Date | string | null; status: string }[],
  now: Date = new Date(),
): { expired: number; soon: number } {
  let expired = 0;
  let soon = 0;
  for (const q of quotes) {
    if (q.status === "KABUL" || q.status === "RED") continue;
    const state = quoteValidityState(q.validUntil, now);
    if (!state) continue;
    if (state.tone === "expired") expired++;
    else if (state.tone === "soon") soon++;
  }
  return { expired, soon };
}
