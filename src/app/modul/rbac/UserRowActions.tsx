"use client";

import { useState, useTransition } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import { ROLES } from "@/lib/constants";
import { ERP_FIELD_SM } from "@/lib/ui-classes";
import Modal from "@/components/Modal";
import PasswordInput from "@/components/PasswordInput";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { updateUserRole, resetUserPassword, softDeleteUser } from "./actions";

export default function UserRowActions({
  id,
  fullName,
  role,
  kendisi,
}: {
  id: string;
  fullName: string;
  role: string;
  kendisi: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [sifreAcik, setSifreAcik] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [secilenRol, setSecilenRol] = useState(role);
  const { showToast } = useToast();
  const confirm = useConfirm();

  async function rolDegistir(yeniRol: string) {
    if (yeniRol === role) return;

    if (yeniRol === "ADMIN") {
      const onay = await confirm({
        title: "ADMIN yetkisi verilsin mi?",
        message:
          `${fullName} ADMIN olacak. ADMIN bütün modülleri görür, kullanıcı ` +
          `açabilir, rol değiştirebilir ve kullanıcı silebilir.`,
        confirmLabel: "ADMIN yap",
        cancelLabel: "Vazgeç",
        tone: "danger",
      });
      if (!onay) {
        setSecilenRol(role);
        return;
      }
    }

    startTransition(async () => {
      const r = await updateUserRole(id, yeniRol);
      if (r?.ok) showToast(`${fullName} rolü güncellendi.`, "success");
      else {
        setSecilenRol(role);
        showToast(r?.error ?? "Rol değiştirilemedi.", "error");
      }
    });
  }

  function sifreSifirla(formData: FormData) {
    setHata(null);
    startTransition(async () => {
      const r = await resetUserPassword(id, formData);
      if (r?.ok) {
        setSifreAcik(false);
        showToast(`${fullName} için şifre sıfırlandı.`, "success");
      } else {
        setHata(r?.error ?? "Şifre sıfırlanamadı.");
      }
    });
  }

  async function sil() {
    const onay = await confirm({
      title: "Kullanıcı silinsin mi?",
      message:
        `${fullName} silinecek. Kayıt veritabanından kalkmaz, damgalanır — ` +
        `geçmiş denetim kayıtlarında kimin ne yaptığı okunabilir kalır. ` +
        `Kullanıcı bir daha giriş yapamaz.`,
      confirmLabel: "Sil",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });
    if (!onay) return;
    startTransition(async () => {
      const r = await softDeleteUser(id);
      if (r?.ok) showToast(`${fullName} silindi.`, "success");
      else showToast(r?.error ?? "Silinemedi.", "error");
    });
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <select
        value={secilenRol}
        disabled={pending}
        onChange={(e) => {
          setSecilenRol(e.target.value);
          void rolDegistir(e.target.value);
        }}
        className={`${ERP_FIELD_SM} w-auto`}
        title="Rolü değiştir"
      >
        {ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => setSifreAcik(true)}
        disabled={pending}
        className="rounded p-1.5 text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 disabled:opacity-50 dark:hover:bg-sky-500/10 dark:hover:text-sky-400"
        title="Şifre sıfırla"
      >
        <KeyRound className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => void sil()}
        disabled={pending || kendisi}
        className="rounded p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
        title={kendisi ? "Kendi hesabınızı silemezsiniz" : "Sil"}
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <Modal
        isOpen={sifreAcik}
        onClose={() => setSifreAcik(false)}
        title={`Şifre sıfırla — ${fullName}`}
      >
        <form action={sifreSifirla} className="flex flex-col gap-3 text-left">
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Eski şifre sorulmaz; bu, kullanıcının şifresini unuttuğu durumda
            yöneticinin yaptığı sıfırlamadır. Yeni şifreyi kullanıcıya siz
            iletirsiniz.
          </p>
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Yeni şifre
            <PasswordInput
              name="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="En az 6 karakter"
              className={ERP_FIELD_SM}
            />
          </label>
          {hata && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {hata}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSifreAcik(false)} className="erp-btn-secondary">
              Vazgeç
            </button>
            <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
              {pending ? "Kaydediliyor…" : "Sıfırla"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
