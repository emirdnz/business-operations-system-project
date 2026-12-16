"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deletePurchaseRequest } from "./actions";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";

export default function DeleteRequestButton({ requestId }: { requestId: string }) {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const confirm = useConfirm();

  async function handleDelete() {
    if (!(await confirm({ title: "Talep silinsin mi?", message: "Satın alma talebi listeden kalkar.", confirmLabel: "Sil", cancelLabel: "Vazgeç", tone: "danger" }))) return;
    startTransition(async () => {
      const res = await deletePurchaseRequest(requestId).catch(() => null);
      if (!res?.ok) showToast(res?.error ?? "Silinemedi.", "error");
    });
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={pending}
      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/20 dark:hover:text-rose-400 transition disabled:opacity-50"
      title="Sil"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
