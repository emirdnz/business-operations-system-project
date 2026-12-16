interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-200 dark:bg-white/[0.08] ${className}`}
    />
  );
}

export function SkeletonText({ className = "" }: SkeletonProps) {
  return <Skeleton className={`h-4 ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="erp-card rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-4">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="flex-1 space-y-2">
          <SkeletonText className="w-32" />
          <SkeletonText className="w-20 h-3" />
        </div>
      </div>
      <div className="space-y-3">
        <SkeletonText className="w-full" />
        <SkeletonText className="w-3/4" />
        <SkeletonText className="w-1/2" />
      </div>
    </div>
  );
}

export function SkeletonTableRow({ cols = 6 }: { cols?: number }) {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: cols }).map((_, i) => (
        <td
          key={i}
          className="border-b border-slate-100 px-6 py-4 dark:border-white/[0.06]"
        >
          <Skeleton className={`h-4 ${i === 0 ? "w-24" : i === cols - 1 ? "w-16" : "w-32"}`} />
        </td>
      ))}
    </tr>
  );
}

export function SkeletonTable({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-x-auto erp-card rounded-2xl">
      <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left text-sm">
        <thead className="bg-slate-50 dark:bg-white/[0.03]">
          <tr>
            {Array.from({ length: cols }).map((_, i) => (
              <th
                key={i}
                className="border-b border-slate-200 px-6 py-4 dark:border-white/[0.08]"
              >
                <Skeleton className="h-3 w-16" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, i) => (
            <SkeletonTableRow key={i} cols={cols} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
