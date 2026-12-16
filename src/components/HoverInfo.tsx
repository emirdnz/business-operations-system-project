import type { ReactNode } from "react";

export default function HoverInfo({
  icon,
  children,
  side = "top",
  align = "center",
  widthClass = "min-w-[200px] max-w-[280px]",
}: {
  icon: ReactNode;
  children: ReactNode;
  side?: "top" | "bottom";
  align?: "center" | "start";
  widthClass?: string;
}) {
  const pos =
    side === "top"
      ? "bottom-full mb-2"
      : "top-full mt-2";
  const hAlign = align === "start" ? "-left-2" : "left-1/2 -translate-x-1/2";

  return (
    <span className="group/hoverinfo relative inline-flex cursor-help items-center">
      {icon}
      <span
        role="tooltip"
        className={`pointer-events-none absolute ${hAlign} z-50 ${pos} ${widthClass} rounded-lg border border-slate-700/60 bg-slate-900 px-3 py-2 text-left text-[11px] leading-relaxed text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover/hoverinfo:opacity-100 dark:border-zinc-700 dark:bg-zinc-800`}
      >
        {children}
      </span>
    </span>
  );
}
