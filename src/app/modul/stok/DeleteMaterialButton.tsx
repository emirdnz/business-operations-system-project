"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { softDeleteMaterial } from "./actions";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";

export default function DeleteMaterialButton({ materialId }: { materialId: string }) {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const confirm = useConfirm();

  async function handleDelete() {
    if (!(await confirm({ title: "Stok kartı silinsin mi?", message: "Kart listeden kalkar; hareket geçmişi durur.", confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      const res = await softDeleteMaterial(materialId);
      if (res?.ok) {
        showToast("Stok kartı silindi.", "success");
      } else {
        showToast(res?.error ?? "Silinirken bir hata oluştu", "error");
      }
    });
  }

  return (
    <button
      onClick={handleDelete}
      disabled={pending}
      title="Sil"
      className="inline-flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-900/20 dark:hover:text-rose-400 transition disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
