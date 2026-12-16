"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import Modal from "@/components/Modal";
import PasswordInput from "@/components/PasswordInput";
import { ROLES } from "@/lib/constants";
import { createUser } from "./actions";

export default function NewUserForm() {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createUser(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  

  

  

  return (
    <>
      <button
        onClick={openModal}
        className="erp-btn-primary"
      >
        <Plus className="h-4 w-4" />
        Yeni Kullanıcı
      </button>

      <Modal {...modalProps} title="Yeni Kullanıcı">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
        <label className="text-xs font-medium text-slate-500">
          Ad Soyad *
          <input name="fullName" required className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          E-posta *
          <input name="email" type="email" required className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Rol
          <select name="role" defaultValue="OPERATOR" className={`mt-1 ${inputCls}`}>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Şifre * (min 6)
          <PasswordInput name="password" required autoComplete="new-password" className={inputCls} />
        </label>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
            {error}
          </p>
        )}

        <div className="sm:col-span-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => void requestClose()}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60"
          >
            {pending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </form>
    
          );
        })()}
      </Modal>
    </>
  );
}