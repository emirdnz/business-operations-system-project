import { AlertTriangle } from "lucide-react";

export default function RevisionBanner({
  orderNo,
  summary,
  date,
  userName,
  detail,
  className = "",
}: {
  orderNo: string;
  summary: string;
  date?: Date | string | null;
  userName?: string | null;
  detail?: string;
  className?: string;
}) {
  const dateStr = date
    ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(date))
    : null;

  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 dark:border-orange-500/30 dark:bg-orange-500/10 ${className}`}
      role="status"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
      <div className="min-w-0 text-xs leading-relaxed">
        <p className="font-semibold text-orange-800 dark:text-orange-300">
          Sipariş revize edildi — {summary}
          {(dateStr || userName) && (
            <span className="ml-1 font-normal text-orange-700/80 dark:text-orange-400/80">
              ({[dateStr, userName].filter(Boolean).join(", ")})
            </span>
          )}
        </p>
        {detail && <p className="mt-0.5 text-orange-700/90 dark:text-orange-400/90">{detail}</p>}
        <p className="mt-0.5 text-[10px] font-mono text-orange-600/70 dark:text-orange-500/70">{orderNo}</p>
      </div>
    </div>
  );
}
