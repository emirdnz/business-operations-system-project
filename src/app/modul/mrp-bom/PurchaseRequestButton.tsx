"use client";

import { useTransition } from "react";
import { ShoppingCart } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { createPurchaseRequestForShortfall } from "./actions";

export default function PurchaseRequestButton({ materialId, shortfall }: { materialId: string, shortfall: number }) {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  return (
    <button
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const res = await createPurchaseRequestForShortfall(materialId, shortfall);
          if (res.ok) {
            showToast("Acil satın alma talebi oluşturuldu.", "success");
          } else {
            showToast(res.error || "Talep oluşturulamadı.", "error");
          }
        });
      }}
      className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-1 text-[10px] font-semibold text-zinc-100 transition hover:bg-rose-700 disabled:opacity-50"
      title="Eksik miktar için Acil Talep Aç"
    >
      <ShoppingCart className="h-3 w-3" />
      {pending ? "Açılıyor..." : "Talep Aç"}
    </button>
  );
}
