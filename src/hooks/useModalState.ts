"use client";

import { useCallback, useState } from "react";
import { useModalFormClose } from "@/hooks/useModalFormClose";

export function useSimpleFormDirty() {
  const [isDirty, setDirty] = useState(false);

  const markDirty = useCallback(() => setDirty(true), []);
  const resetDirty = useCallback(() => setDirty(false), []);

  const formProps = {
    onChange: markDirty,
  } as const;

  return { isDirty, markDirty, resetDirty, formProps };
}

export function useModalState() {
  const [open, setOpen] = useState(false);
  const { isDirty, resetDirty, formProps } = useSimpleFormDirty();

  const { requestClose } = useModalFormClose({
    isDirty,
    onClose: () => setOpen(false),
    onReset: resetDirty,
  });

  const openModal = useCallback(() => setOpen(true), []);
  const closeAfterSave = useCallback(() => {
    resetDirty();
    setOpen(false);
  }, [resetDirty]);

  return {
    open,
    setOpen,
    openModal,
    isDirty,
    resetDirty,
    formProps,
    requestClose,
    closeAfterSave,
    modalProps: {
      isOpen: open,
      onClose: () => setOpen(false),
      isDirty,
      onAfterClose: resetDirty,
    } as const,
  };
}

export function contactsHaveData(
  contacts: { name: string; title: string; phone: string; landline: string; extension: string; email: string }[]
) {
  return contacts.some(
    (c) =>
      c.name.trim() !== "" ||
      c.title.trim() !== "" ||
      c.phone.trim() !== "" ||
      c.landline.trim() !== "" ||
      c.extension.trim() !== "" ||
      c.email.trim() !== ""
  );
}
