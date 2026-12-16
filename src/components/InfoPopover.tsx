"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

const POPOVER_WIDTH = 360;
const POPOVER_EST_HEIGHT = 340;
const EDGE_GAP = 8;

export default function InfoPopover({
  label,
  iconHoverClass = "hover:text-blue-500",
  children,
}: {
  label: string;
  iconHoverClass?: string;
  children: React.ReactNode;
}) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null);

  const open = useCallback(() => {
    const r = anchorRef.current?.getBoundingClientRect();
    if (!r) return;
    const half = POPOVER_WIDTH / 2;
    const center = r.left + r.width / 2;
    const left = Math.min(Math.max(center, half + EDGE_GAP), window.innerWidth - half - EDGE_GAP);
    const spaceBelow = window.innerHeight - r.bottom;
    const above = spaceBelow < POPOVER_EST_HEIGHT && r.top > spaceBelow;
    setPos({ top: above ? r.top - 10 : r.bottom + 10, left, above });
  }, []);

  const close = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [pos, close]);

  return (
    <span
      ref={anchorRef}
      tabIndex={0}
      aria-label={label}
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={open}
      onBlur={close}
      className="inline-flex shrink-0 items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50"
    >
      <Info className={`h-3.5 w-3.5 cursor-help text-slate-400 transition-colors ${iconHoverClass}`} />
      {pos &&
        createPortal(
          <span
            role="tooltip"
            style={{ top: pos.top, left: pos.left, width: POPOVER_WIDTH }}
            className={`pointer-events-none fixed z-[10040] block -translate-x-1/2 ${pos.above ? "-translate-y-full" : ""} whitespace-normal rounded-xl border border-slate-200 bg-white p-5 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-700 shadow-xl dark:border-neutral-800 dark:bg-neutral-900 dark:text-slate-200 dark:shadow-none`}
          >
            {children}
          </span>,
          document.body
        )}
    </span>
  );
}
