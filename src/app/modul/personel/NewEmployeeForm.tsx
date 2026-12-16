"use client";

import { useState, useTransition } from "react";
import { useModalState } from "@/hooks/useModalState";
import { Plus } from "lucide-react";
import { createEmployee } from "./actions";
import Modal from "@/components/Modal";
import PhoneInput from "@/components/PhoneInput";

const inputCls =
  "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

export default function NewEmployeeForm() {
  const { openModal, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createEmployee(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button onClick={openModal} className="erp-btn-primary">
        <Plus className="h-4 w-4" />
        Yeni Personel
      </button>

      <Modal {...modalProps} title="Yeni Personel">
        <form
          action={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          {...formProps}
        >
          <label className="erp-form-label">
            <span>
              Ad Soyad <span className="erp-form-required">*</span>
            </span>
            <input name="fullName" required maxLength={100} className={inputCls} />
          </label>

          <label className="erp-form-label">
            Görev / Unvan
            <input
              name="title"
              placeholder="örn. CNC Operatörü"
              maxLength={50}
              className={inputCls}
            />
          </label>

          <div className="erp-form-label sm:col-span-2">
            Telefon
            <PhoneInput name="phone" value="" ariaLabel="Telefon" />
          </div>

          <label className="erp-form-label">
            E-posta
            <input name="email" type="email" className={inputCls} />
          </label>

          <label className="erp-form-label">
            İşe Giriş Tarihi
            <input name="startDate" type="date" className={inputCls} />
          </label>

          <label className="erp-form-label">
            TC Kimlik No
            <input
              name="tcNo"
              maxLength={11}
              className={inputCls}
              placeholder="11 haneli TC no"
            />
          </label>

          <label className="erp-form-label sm:col-span-2">
            Adres
            <textarea
              name="address"
              rows={2}
              className={`${inputCls} resize-none`}
              placeholder="Personel adresi..."
            />
          </label>

          <label className="erp-form-label sm:col-span-2">
            Ana özgeçmiş / CV <span className="font-normal text-slate-400">(isteğe bağlı)</span>
            <input
              name="resumeFile"
              type="file"
              className={`${inputCls} erp-file-input`}
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx"
            />
            <span className="mt-1 block text-xs text-slate-500">
              Detay sayfasında özlük dosyası (kimlik, sözleşme, sağlık vb.) yönetilir.
            </span>
          </label>

          <label className="erp-form-label sm:col-span-2">
            Not
            <input name="notes" maxLength={500} className={inputCls} />
          </label>

          {error && (
            <p className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => void requestClose()}
              className="erp-btn-secondary"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={pending}
              className="erp-btn-primary disabled:opacity-60"
            >
              {pending ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
