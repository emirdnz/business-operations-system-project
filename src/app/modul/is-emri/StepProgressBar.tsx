"use client";

function stepColor(status: string) {
  if (status === "TAMAMLANDI") return "bg-emerald-500";
  if (status === "URETIMDE" || status === "DEVAM") return "bg-sky-500";
  return "bg-slate-200 dark:bg-neutral-800";
}

const PENDING_STRIPES = {
  backgroundImage:
    "repeating-linear-gradient(45deg, rgb(251 146 60 / 0.65) 0 5px, transparent 5px 10px)",
};

export default function StepProgressBar({
  steps,
}: {
  steps: { status: string; name: string; isRework?: boolean }[];
}) {
  const planned = steps.filter((s) => !s.isRework);
  const reworkOpen = steps.filter((s) => s.isRework && s.status !== "TAMAMLANDI").length;

  const total = planned.length;
  const done = planned.filter((s) => s.status === "TAMAMLANDI").length;
  const awaiting = planned.filter((s) => s.status === "ONAY_BEKLIYOR").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200 ring-1 ring-slate-300/50 dark:bg-neutral-900 dark:ring-slate-600/50">
        {planned.map((s, i) => {
          const isAwaiting = s.status === "ONAY_BEKLIYOR";
          return (
            <div
              key={i}
              title={`${s.name}: ${isAwaiting ? "Şef onayı bekliyor (ilerlemeye sayılmaz)" : s.status}`}
              className={`h-full flex-1 border-r border-white/30 last:border-0 transition-colors ${
                isAwaiting ? "bg-slate-200 dark:bg-neutral-800" : stepColor(s.status)
              }`}
              style={isAwaiting ? PENDING_STRIPES : undefined}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-600 dark:text-slate-300">
          {done}/{total} adım
          {awaiting > 0 && (
            <span className="ml-1.5 font-semibold text-orange-600 dark:text-orange-400">
              · {awaiting} onay bekliyor
            </span>
          )}
          {reworkOpen > 0 && (
            <span className="ml-1.5 font-semibold text-orange-600 dark:text-orange-400">
              · {reworkOpen} düzeltme açık
            </span>
          )}
        </span>
        <span
          className={`font-semibold ${
            pct === 100 ? "text-emerald-600" : pct > 0 ? "text-sky-600" : "text-slate-400"
          }`}
        >
          %{pct}
        </span>
      </div>
    </div>
  );
}
