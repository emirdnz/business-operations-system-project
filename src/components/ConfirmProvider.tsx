"use client";

import { createContext, useCallback, useContext, useRef, useState, useEffect } from "react";
import { AlertTriangle, Trash2, Info } from "lucide-react";

type ConfirmTone = "danger" | "warning" | "info" | "primary";

type ConfirmOptions = {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
};

type InternalState = ConfirmOptions & { open: boolean };

type ConfirmContextValue = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

const toneStyles: Record<ConfirmTone, { icon: typeof AlertTriangle; iconWrap: string; confirmBtn: string }> = {
  danger: {
    icon: Trash2,
    iconWrap: "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
    confirmBtn: "bg-rose-600 hover:bg-rose-700",
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
    confirmBtn: "bg-amber-600 hover:bg-amber-700",
  },
  info: {
    icon: Info,
    iconWrap: "bg-sky-100 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400",
    confirmBtn: "bg-sky-600 hover:bg-sky-700",
  },
  primary: {
    icon: AlertTriangle,
    iconWrap: "bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400",
    confirmBtn: "bg-blue-600 hover:bg-blue-700",
  },
};

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<InternalState>({ open: false, message: "" });
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    setState({ ...options, open: true });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = useCallback((result: boolean) => {
    setState((s) => ({ ...s, open: false }));
    resolver.current?.(result);
    resolver.current = null;
  }, []);

  useEffect(() => {
    if (!state.open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close(false);
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [state.open, close]);

  const tone = state.tone ?? "danger";
  const t = toneStyles[tone];
  const Icon = t.icon;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state.open && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm"
          onClick={() => close(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="confirm-pop w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)]"
          >
            <div className="flex gap-4">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${t.iconWrap}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-slate-900 dark:text-[var(--color-heading)]">
                  {state.title ?? "Onaylıyor musunuz?"}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-[var(--color-text)]">
                  {state.message}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => close(false)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-[var(--color-text)] dark:hover:bg-[var(--color-input)]"
              >
                {state.cancelLabel ?? "Vazgeç"}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => close(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-zinc-100 transition ${t.confirmBtn}`}
              >
                {tone === "danger" && <Trash2 className="h-4 w-4" />}
                {state.confirmLabel ?? "Onayla"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    if (typeof window === "undefined") {
      return async () => false;
    }
    throw new Error("useConfirm ConfirmProvider içinde kullanılmalı");
  }
  return ctx;
}
