"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";

export default function CapsLockIndicator() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function isTextField(el: Element | null): boolean {
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
    }

    function checkCapsLock(e: KeyboardEvent) {
      const active = isTextField(document.activeElement);
      setVisible(active && e.getModifierState?.("CapsLock") === true);
    }

    function onFocusOut() {
      setTimeout(() => {
        if (!isTextField(document.activeElement)) setVisible(false);
      }, 0);
    }

    window.addEventListener("keydown", checkCapsLock);
    window.addEventListener("keyup", checkCapsLock);
    window.addEventListener("blur", () => setVisible(false));
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("keydown", checkCapsLock);
      window.removeEventListener("keyup", checkCapsLock);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-6 z-[10000] -translate-x-1/2 whitespace-nowrap flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800 shadow-lg dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400">
      <Lock className="h-4 w-4 shrink-0" />
      Caps Lock açık — büyük/küçük harfe dikkat edin
    </div>
  );
}
