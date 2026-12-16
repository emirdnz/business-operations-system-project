"use client";

import { useCallback } from "react";
import { useConfirm } from "@/components/ConfirmProvider";

export type GuardedCloseOptions = {
  isDirty: boolean;
  title?: string;
  message?: string;
  tone?: "danger" | "warning" | "info" | "primary";
  onConfirmClose?: () => void;
};

const DEFAULT_TITLE = "Kaydedilmemiş değişiklikler";
const DEFAULT_MESSAGE =
  "Kaydedilmemiş değişiklikleriniz var. Çıkmak istediğinize emin misiniz?";

export function useGuardedClose() {
  const confirm = useConfirm();

  return useCallback(
    async ({
      isDirty,
      title = DEFAULT_TITLE,
      message = DEFAULT_MESSAGE,
      onConfirmClose,
      ...options
    }: GuardedCloseOptions): Promise<boolean> => {
      if (!isDirty) {
        onConfirmClose?.();
        return true;
      }

      const ok = await confirm({
        title,
        message,
        confirmLabel: "Çık",
        cancelLabel: "Kal",
        tone: options.tone ?? "warning",
      });

      if (ok) {
        onConfirmClose?.();
      }
      return ok;
    },
    [confirm]
  );
}
