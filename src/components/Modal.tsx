"use client";

import { useEffect, useId, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { registerModal, unregisterModal, isTopModal } from "@/lib/modal-stack";
import { useGuardedClose } from "@/hooks/useGuardedClose";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
  isDirty?: boolean;
  dirtyTitle?: string;
  dirtyMessage?: string;
  dirtyTone?: "danger" | "warning" | "info" | "primary";
  onAfterClose?: () => void;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = "max-w-2xl",
  isDirty = false,
  dirtyTitle,
  dirtyMessage,
  dirtyTone,
  onAfterClose,
  closeOnBackdrop = true,
  closeOnEscape = true,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const modalIdRef = useRef<string | null>(null);
  const guardedClose = useGuardedClose();
  const titleId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleRequestClose = useCallback(async () => {
    await guardedClose({
      isDirty,
      title: dirtyTitle,
      message: dirtyMessage,
      tone: dirtyTone,
      onConfirmClose: () => {
        onAfterClose?.();
        onClose();
      },
    });
  }, [guardedClose, isDirty, dirtyTitle, dirtyMessage, dirtyTone, onAfterClose, onClose]);

  useEffect(() => {
    if (!mounted || !isOpen) return;

    modalIdRef.current = registerModal(() => {
      void handleRequestClose();
    });

    return () => {
      if (modalIdRef.current) {
        unregisterModal(modalIdRef.current);
        modalIdRef.current = null;
      }
    };
  }, [mounted, isOpen, handleRequestClose]);

  useEffect(() => {
    if (!mounted || !isOpen || !closeOnEscape) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const id = modalIdRef.current;
      if (!id || !isTopModal(id)) return;
      if (document.querySelector('[role="alertdialog"]')) return;
      if (document.activeElement instanceof HTMLSelectElement) return;

      e.preventDefault();
      e.stopPropagation();
      void handleRequestClose();
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [mounted, isOpen, closeOnEscape, handleRequestClose]);

  useEffect(() => {
    if (!mounted) return;
    document.body.style.overflow = isOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, mounted]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm dark:bg-black/65"
      onClick={closeOnBackdrop ? () => void handleRequestClose() : undefined}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto erp-card rounded-2xl shadow-sm dark:shadow-none custom-scrollbar`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--color-panel-border)] bg-[var(--color-panel)]/95 px-6 py-4 backdrop-blur-md">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight text-[var(--color-heading)]">
            {title}
          </h2>
          <button
            onClick={() => void handleRequestClose()}
            type="button"
            className="erp-btn-ghost rounded-lg p-2"
            aria-label="Kapat (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
