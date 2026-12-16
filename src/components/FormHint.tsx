import { Info, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

type HintTone = "info" | "warning" | "success";

const TONE_STYLES: Record<HintTone, { box: string; icon: string; text: string }> = {
  info: {
    box: "border-sky-200/80 bg-sky-50/90 dark:border-sky-500/25 dark:bg-sky-500/10",
    icon: "text-sky-600 dark:text-sky-400",
    text: "text-sky-900/80 dark:text-sky-100/75",
  },
  warning: {
    box: "border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10",
    icon: "text-amber-600 dark:text-amber-400",
    text: "text-amber-900 dark:text-amber-200",
  },
  success: {
    box: "border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10",
    icon: "text-emerald-600 dark:text-emerald-400",
    text: "text-emerald-900 dark:text-emerald-200",
  },
};

const TONE_ICONS: Record<HintTone, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
};

export function FormHint({
  tone = "info",
  className = "",
  children,
}: {
  tone?: HintTone;
  className?: string;
  children: ReactNode;
}) {
  const style = TONE_STYLES[tone];
  const Icon = TONE_ICONS[tone];

  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 ${style.box} ${className}`}>
      <Icon className={`mt-px h-4 w-4 shrink-0 ${style.icon}`} />
      <p className={`text-xs leading-relaxed ${style.text}`}>{children}</p>
    </div>
  );
}

export function FieldHint({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`mt-1 flex items-start gap-1.5 text-[11px] font-normal leading-snug text-slate-500 dark:text-[var(--color-text-muted)] ${className}`}
    >
      <Info className="mt-0.5 h-3 w-3 shrink-0 opacity-70" />
      <span>{children}</span>
    </span>
  );
}

export default FormHint;
