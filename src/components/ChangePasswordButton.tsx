"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import Modal from "@/components/Modal";
import PasswordInput from "@/components/PasswordInput";
import { useToast } from "@/components/ToastProvider";
import { changeOwnPassword, type PasswordChangeState } from "@/app/giris/actions";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD } from "@/lib/ui-classes";

const bos: PasswordChangeState = {};

export default function ChangePasswordButton({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, pending] = useActionState(changeOwnPassword, bos);
  const { showToast } = useToast();
  const sonDurum = useRef<PasswordChangeState>(bos);

  useEffect(() => {
    if (state === sonDurum.current) return;
    sonDurum.current = state;
    if (state.success) {
      showToast("Şifreniz değiştirildi. Bir sonraki girişte yeni şifrenizi kullanın.", "success");
      setOpen(false);
      setFormKey((k) => k + 1);
    }
  }, [state, showToast]);

  const kapat = () => {
    setOpen(false);
    setFormKey((k) => k + 1);
  };

  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={title}
        onClick={() => setOpen(true)}
        className="rounded-lg p-1.5 text-zinc-400 hover:bg-[var(--color-inset)] hover:text-[var(--color-heading)] dark:hover:bg-white/5"
      >
        <KeyRound className="h-3.5 w-3.5" />
      </button>
      <Modal isOpen={open} onClose={kapat} title="Şifremi Değiştir" maxWidth="max-w-md">
        <form key={formKey} action={formAction} className="space-y-4">
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
            Mevcut şifre
            <PasswordInput name="currentPassword" autoComplete="current-password" required className={ERP_FIELD} />
          </label>
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
            Yeni şifre (en az 6 karakter)
            <PasswordInput name="newPassword" autoComplete="new-password" minLength={6} required className={ERP_FIELD} />
          </label>
          <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
            Yeni şifre (tekrar)
            <PasswordInput name="newPasswordRepeat" autoComplete="new-password" minLength={6} required className={ERP_FIELD} />
          </label>
          {state.error && !pending && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={kapat} className={ERP_BTN_SECONDARY}>
              Vazgeç
            </button>
            <button type="submit" disabled={pending} className={ERP_BTN_PRIMARY}>
              {pending ? "Kaydediliyor…" : "Şifreyi Değiştir"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
