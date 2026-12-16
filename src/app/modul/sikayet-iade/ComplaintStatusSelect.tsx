"use client";

import { useEffect, useRef, useState, useTransition, useOptimistic } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, ShieldAlert, CheckCircle2, ArrowRightLeft } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { updateComplaintStatus } from "./actions";

const STATUS_OPTIONS = ["İncelemede", "Çözüldü", "İade Kabul"] as const;

const STATUS_META: Record<string, { icon: typeof ShieldAlert; cls: string }> = {
  "İncelemede": {
    icon: ShieldAlert,
    cls: "border-amber-500/30 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
  },
  "Çözüldü": {
    icon: CheckCircle2,
    cls: "border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
  },
  "İade Kabul": {
    icon: ArrowRightLeft,
    cls: "border-rose-500/30 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400",
  },
};

export default function ComplaintStatusSelect({
  id,
  value,
}: {
  id: string;
  value: string;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(
    value,
    (_state, newStatus: string) => newStatus,
  );

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (
        btnRef.current && popRef.current &&
        !btnRef.current.contains(e.target as Node) &&
        !popRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onScroll() { setOpen(false); }
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  useEffect(() => {
    if (open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const width = 176;
      const left = Math.max(8, Math.min(r.left + window.scrollX, window.innerWidth - width - 8));
      setPos({ top: r.bottom + window.scrollY + 4, left });
    }
  }, [open]);

  function choose(next: string) {
    setOpen(false);
    if (next === optimisticStatus) return;
    startTransition(async () => {
      setOptimisticStatus(next);
      const res = await updateComplaintStatus(id, next);
      if (res?.ok) {
        showToast(`Kayıt durumu: ${next}`, "success");
      } else {
        showToast(res?.error ?? "Durum güncellenemedi.", "error");
      }
    });
  }

  const current = STATUS_META[optimisticStatus] ?? STATUS_META["İncelemede"];
  const CurrentIcon = current.icon;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${current.cls}`}
      >
        <CurrentIcon className="h-3 w-3" />
        {optimisticStatus}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>

      {mounted && open && createPortal(
        <div
          ref={popRef}
          className="absolute z-[9999] w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 dark:shadow-black/60"
          style={{ top: pos.top, left: pos.left }}
        >
          {STATUS_OPTIONS.map((s) => {
            const meta = STATUS_META[s];
            const Icon = meta.icon;
            const isSelected = s === optimisticStatus;
            return (
              <button
                key={s}
                type="button"
                onClick={() => choose(s)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">{s}</span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-sky-500" />}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </>
  );
}
