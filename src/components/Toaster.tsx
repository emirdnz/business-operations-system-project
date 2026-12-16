"use client";

import { CheckCircle2, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { useToast, type ToastType } from "./ToastProvider";

const styles: Record<ToastType, string> = {
  success: "border-emerald-500/30 bg-emerald-950/80 text-emerald-200",
  error: "border-rose-500/30 bg-rose-950/80 text-rose-200",
  info: "border-sky-500/30 bg-sky-950/80 text-sky-200",
  warning: "border-amber-500/30 bg-amber-950/80 text-amber-200",
};

const icons: Record<ToastType, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
};

export default function Toaster() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[10050] flex flex-col items-center justify-center gap-2 p-4"
    >
      {toasts.map((t) => {
        const Icon = icons[t.type];
        return (
          <div
            key={t.id}
            role={t.type === "error" || t.type === "warning" ? "alert" : "status"}
            title="Kapatmak için tıklayın"
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto flex w-full max-w-md cursor-pointer items-start gap-3 rounded-xl border px-5 py-4 text-[15px] shadow-2xl backdrop-blur-sm ${styles[t.type]} ${
              t.leaving ? "toast-out" : "toast-in"
            }`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0 opacity-80" />
            <span className="leading-snug break-words min-w-0">{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
