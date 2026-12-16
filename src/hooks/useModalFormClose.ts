"use client";

import { useCallback } from "react";
import type { FieldValues, UseFormReset } from "react-hook-form";
import { useGuardedClose } from "@/hooks/useGuardedClose";

type UseModalFormCloseOptions<T extends FieldValues> = {
  isDirty: boolean;
  extraDirty?: boolean;
  onClose: () => void;
  reset?: UseFormReset<T>;
  onReset?: () => void;
};

export function useModalFormClose<T extends FieldValues>({
  isDirty,
  extraDirty = false,
  onClose,
  reset,
  onReset,
}: UseModalFormCloseOptions<T>) {
  const guardedClose = useGuardedClose();
  const dirty = isDirty || extraDirty;

  const resetAll = useCallback(() => {
    reset?.();
    onReset?.();
  }, [reset, onReset]);

  const requestClose = useCallback(async () => {
    await guardedClose({
      isDirty: dirty,
      onConfirmClose: () => {
        resetAll();
        onClose();
      },
    });
  }, [guardedClose, dirty, resetAll, onClose]);

  return { requestClose, isFormDirty: dirty, resetAll };
}
