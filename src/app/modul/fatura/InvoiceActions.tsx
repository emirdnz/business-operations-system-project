"use client";

import { useTransition } from "react";
import { Trash2, Eye } from "lucide-react";
import Link from "next/link";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { softDeleteInvoice } from "./actions";

export default function InvoiceActions({ id }: { id: string }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function handleDelete() {
    const ok = await confirm({
      title: "Fatura silinsin mi?",
      message: `Bu fatura silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: "Sil",
      tone: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await softDeleteInvoice(id);
      if (res?.ok) showToast("Fatura silindi", "success");
      else showToast(res?.error ?? "Silinemedi", "error");
    });
  }

  return (
    <div className="flex items-center gap-1">
      <Link
        href={`/modul/fatura/${id}`}
        title="Detay/Düzenle"
        className="rounded-md p-1.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600"
      >
        <Eye className="h-4 w-4" />
      </Link>
      <button
        type="button"
        onClick={handleDelete}
        disabled={pending}
        title="Sil"
        className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
