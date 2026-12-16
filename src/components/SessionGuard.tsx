"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";

const WARN_BEFORE_MS = 60 * 1000;
const RENEW_THROTTLE_MS = 5 * 60 * 1000;
const TICK_MS = 1000;

type RenewResult = "ok" | "expired" | "error";

export default function SessionGuard() {
  const deadlineRef = useRef<number | null>(null);
  const lastRenewRef = useRef<number>(0);
  const warningOpenRef = useRef<boolean>(false);

  const [warningOpen, setWarningOpen] = useState(false);
  const [countdown, setCountdown] = useState(Math.ceil(WARN_BEFORE_MS / 1000));

  const goToLogin = useCallback(() => {
    const here =
      window.location.pathname + window.location.search + window.location.hash;
    const next = here && here !== "/" ? `?next=${encodeURIComponent(here)}` : "";
    window.location.href = `/giris${next}`;
  }, []);

  const renew = useCallback(async (): Promise<RenewResult> => {
    lastRenewRef.current = Date.now();
    try {
      const res = await fetch("/api/session/renew", { method: "POST" });
      if (res.status === 401 || res.redirected) return "expired";
      if (!res.ok) return "error";
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; expiresInMs?: number }
        | null;
      if (!data?.ok || typeof data.expiresInMs !== "number") return "expired";
      deadlineRef.current = Date.now() + data.expiresInMs;
      return "ok";
    } catch {
      return "error";
    }
  }, []);

  const setWarn = useCallback((open: boolean) => {
    warningOpenRef.current = open;
    setWarningOpen(open);
  }, []);

  const handleContinue = useCallback(async () => {
    const result = await renew();
    if (result === "ok") setWarn(false);
    else if (result === "expired") goToLogin();
  }, [renew, setWarn, goToLogin]);

  useEffect(() => {
    void renew().then((result) => {
      if (result === "expired") goToLogin();
    });

    const onActivity = () => {
      if (warningOpenRef.current) return;
      if (Date.now() - lastRenewRef.current >= RENEW_THROTTLE_MS) {
        void renew().then((result) => {
          if (result === "expired") goToLogin();
        });
      }
    };

    const events: (keyof WindowEventMap)[] = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }

    const timer = window.setInterval(() => {
      const deadline = deadlineRef.current;
      if (deadline === null) return;

      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        goToLogin();
        return;
      }
      if (remaining <= WARN_BEFORE_MS) {
        setCountdown(Math.ceil(remaining / 1000));
        if (!warningOpenRef.current) setWarn(true);
      } else if (warningOpenRef.current) {
        setWarn(false);
      }
    }, TICK_MS);

    return () => {
      for (const ev of events) window.removeEventListener(ev, onActivity);
      window.clearInterval(timer);
    };
  }, [renew, goToLogin, setWarn]);

  if (!warningOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-warn-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-amber-300 bg-white p-6 shadow-2xl dark:border-amber-600/60 dark:bg-neutral-900">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <h2
            id="session-warn-title"
            className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
          >
            Oturum sona ermek üzere
          </h2>
        </div>
        <p className="mb-1 text-sm text-neutral-600 dark:text-neutral-300">
          Güvenlik amacıyla oturumunuz{" "}
          <span className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {countdown} saniye
          </span>{" "}
          içinde kapanacak.
        </p>
        <p className="mb-5 text-sm text-neutral-500 dark:text-neutral-400">
          Çalışmaya devam etmek için aşağıdaki butona tıklayın.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleContinue}
            className="erp-btn-primary flex-1 px-4 py-2.5 text-sm font-semibold"
          >
            Devam Et
          </button>
          <button
            type="button"
            onClick={goToLogin}
            className="rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Çıkış Yap
          </button>
        </div>
      </div>
    </div>
  );
}
