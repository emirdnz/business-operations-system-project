"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export default function FloatingTip({
  icon,
  children,
  widthClass = "w-[260px]",
}: {
  icon: ReactNode;
  children: ReactNode;
  widthClass?: string;
}) {
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const show = useCallback((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const above = window.innerHeight - r.bottom < 140;
    const left = Math.min(Math.max(r.left + r.width / 2, 140), window.innerWidth - 140);
    setPos({ left, top: above ? r.top - 8 : r.bottom + 8, above });
  }, []);
  const hide = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [pos, hide]);

  return (
    <span
      className="relative inline-flex cursor-help items-center"
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={hide}
      tabIndex={0}
    >
      {icon}
      {pos &&
        createPortal(
          <span
            role="tooltip"
            style={{ left: pos.left, top: pos.top }}
            className={`pointer-events-none fixed z-[200] ${widthClass} -translate-x-1/2 ${pos.above ? "-translate-y-full" : ""} whitespace-pre-line rounded-lg border border-slate-700/60 bg-slate-900 px-3 py-2 text-left text-[11px] leading-relaxed text-white shadow-xl dark:border-zinc-700 dark:bg-zinc-800`}
          >
            {children}
          </span>,
          document.body,
        )}
    </span>
  );
}
