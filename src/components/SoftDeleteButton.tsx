"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";

type DeleteFn = (id: string) => Promise<{ ok: boolean; error?: string }>;

export default function SoftDeleteButton({
  id,
  label,
  deleteAction,
}: {
  id: string;
  label: string;
  deleteAction: DeleteFn;
}) {
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const { showToast } = useToast();

  async function handleClick() {
    const ok = await confirm({
      title: "Kayıt silinsin mi?",
      message: `${label} kaydı silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: "Sil",
      tone: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteAction(id);
      if (res.ok) showToast(`${label} silindi`, "success");
      else showToast(res.error ?? "Silinemedi.", "error");
    });
  }

  return (
    <button
      type="button"
      disabled={pending}
      title={`${label} sil`}
      onClick={handleClick}
      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-red-500/20 dark:hover:text-red-400 disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
