"use client";

import { useTransition } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { deleteAllWorkOrdersForOrder } from "./actions";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";

export default function DeleteAllWorkOrdersButton({ 
  orderId, 
  workOrderCount 
}: { 
  orderId: string; 
  workOrderCount: number;
}) {
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const { showToast } = useToast();

  async function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    const ok = await confirm({
      title: "Tüm İş Emirlerini Sil",
      message: `Bu siparişe ait ${workOrderCount} adet iş emri kalıcı olarak silinecek ve siparişin durumu ALINDI olarak güncellenecek. Emin misiniz?`,
      confirmLabel: "Kalıcı Olarak Sil",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });
    
    if (!ok) return;

    startTransition(async () => {
      const res = await deleteAllWorkOrdersForOrder(orderId);
      if (res?.ok) {
        showToast("Siparişe ait tüm iş emirleri silindi", "success");
      } else {
        showToast(res?.error || "Silme işlemi başarısız.", "error");
      }
    });
  }

  return (
    <button
      onClick={handleClick}
      disabled={pending}
      title="Tüm İş Emirlerini Sil"
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-sm font-medium text-rose-600 shadow-sm transition hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/50 disabled:opacity-50 dark:border-rose-500/20 dark:bg-zinc-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
      <span className="hidden sm:inline">Tümünü Sil</span>
    </button>
  );
}
