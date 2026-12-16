"use client";

import { useTransition } from "react";
import { XCircle, Loader2 } from "lucide-react";
import { cancelWorkOrder } from "./actions";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";

export default function CancelWorkOrderButton({ id, workOrderNo, isMenuItem }: { id: string; workOrderNo: string; isMenuItem?: boolean }) {
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const { showToast } = useToast();

  async function handleClick() {
    const ok = await confirm({
      title: "İş emri iptal edilsin mi?",
      message: `${workOrderNo} numaralı iş emri iptal edilecek.`,
      confirmLabel: "İptal Et",
      cancelLabel: "Vazgeç",
      tone: "warning",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await cancelWorkOrder(id);
      if (res?.ok) showToast(`${workOrderNo} iptal edildi`, "success");
      else showToast(res?.error ? `İptal edilemedi: ${res.error}` : "İptal edilemedi.", "error");
    });
  }

  if (isMenuItem) {
    return (
      <button
        onClick={handleClick}
        disabled={pending}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
        <span>İptal Et</span>
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={pending}
      title="İptal Et"
      className="inline-flex h-7 w-7 items-center justify-center rounded bg-rose-50 text-rose-500 transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-900/50"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
    </button>
  );
}
