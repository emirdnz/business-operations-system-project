import React from "react";

export function Badge({
  children,
  className = "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      {children}
    </span>
  );
}

export function BadgeCritical({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-500/25 dark:text-rose-300">
      {children}
    </span>
  );
}
