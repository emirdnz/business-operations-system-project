"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteMaintenanceRecord } from "./actions";
import { useConfirm } from "@/components/ConfirmProvider";

export default function DeleteMaintenanceButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();

  async function handleDelete() {
    if (!(await confirm({ title: "Bakım kaydı silinsin mi?", message: "Kayıt makinenin geçmişinden kalkar.", confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      await deleteMaintenanceRecord(id);
    });
  }

  return (
    <button
      onClick={handleDelete}
      disabled={pending}
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
      title="Kaydı Sil"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
