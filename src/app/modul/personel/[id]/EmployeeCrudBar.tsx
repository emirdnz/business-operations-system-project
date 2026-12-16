"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { useModalState } from "@/hooks/useModalState";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import PhoneInput from "@/components/PhoneInput";
import { softDeleteEmployee, updateEmployee } from "../actions";

const inputCls =
  "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

type EmployeeEditData = {
  id: string;
  fullName: string;
  title: string | null;
  phone: string | null;
  email: string | null;
  tcNo: string | null;
  address: string | null;
  startDate: string | null;
  notes: string | null;
  active: boolean;
  canDelete: boolean;
};

export default function EmployeeCrudBar({ employee }: { employee: EmployeeEditData }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { openModal, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleUpdate(formData: FormData) {
    setError(null);
    formData.set("id", employee.id);
    startTransition(async () => {
      const res = await updateEmployee(formData);
      if (res?.ok) {
        closeAfterSave();
        router.refresh();
      } else {
        setError(res?.error ?? "Güncelleme başarısız.");
      }
    });
  }

  async function handleDelete() {
    if (!employee.canDelete) return;
    if (!(await confirm({ title: "Personel silinsin mi?", message: `${employee.fullName} listeden kalkar; maaş, izin ve belge geçmişi durur.`, confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      const res = await softDeleteEmployee(employee.id);
      if (res?.ok) router.push("/modul/personel");
      else showToast(res?.error ?? "Silinemedi.", "error");
    });
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={openModal} className="erp-btn-primary inline-flex items-center gap-1.5 text-xs">
          <Pencil className="h-3.5 w-3.5" />
          Düzenle
        </button>
        {employee.canDelete && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Sil
          </button>
        )}
      </div>

      <Modal {...modalProps} title="Personel Düzenle">
        <form action={handleUpdate} className="grid grid-cols-1 gap-4 sm:grid-cols-2" {...formProps}>
          <label className="erp-form-label">
            <span>
              Ad Soyad <span className="erp-form-required">*</span>
            </span>
            <input name="fullName" required defaultValue={employee.fullName} className={inputCls} />
          </label>

          <label className="erp-form-label">
            Görev / Unvan
            <input name="title" defaultValue={employee.title ?? ""} className={inputCls} />
          </label>

          <div className="erp-form-label sm:col-span-2">
            Telefon
            <PhoneInput name="phone" value={employee.phone ?? ""} ariaLabel="Telefon" />
          </div>

          <label className="erp-form-label">
            E-posta
            <input name="email" type="email" defaultValue={employee.email ?? ""} className={inputCls} />
          </label>

          <label className="erp-form-label">
            İşe Giriş Tarihi
            <input name="startDate" type="date" defaultValue={employee.startDate ?? ""} className={inputCls} />
          </label>

          <label className="erp-form-label">
            TC Kimlik No
            <input name="tcNo" maxLength={11} defaultValue={employee.tcNo ?? ""} className={inputCls} />
          </label>

          <label className="erp-form-label sm:col-span-2">
            Adres
            <textarea name="address" rows={2} defaultValue={employee.address ?? ""} className={`${inputCls} resize-none`} />
          </label>

          <label className="erp-form-label sm:col-span-2">
            Not
            <input name="notes" defaultValue={employee.notes ?? ""} className={inputCls} />
          </label>

          <label className="erp-form-label">
            Durum
            <select name="active" defaultValue={employee.active ? "true" : "false"} className={inputCls}>
              <option value="true">Aktif</option>
              <option value="false">Pasif</option>
            </select>
          </label>

          {error && (
            <p className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => void requestClose()} className="erp-btn-secondary">
              Vazgeç
            </button>
            <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
              {pending ? "Kaydediliyor..." : "Güncelle"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
