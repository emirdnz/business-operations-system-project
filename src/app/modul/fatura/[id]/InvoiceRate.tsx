"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import KurAlani from "@/components/KurAlani";
import { useToast } from "@/components/ToastProvider";
import { setInvoiceExchangeRate } from "../actions";

export default function InvoiceRate({
  invoiceId,
  currency,
  rate,
  locked,
  satis,
}: {
  invoiceId: string;
  currency: string;
  rate: number | null;
  locked: boolean;
  satis: boolean;
}) {
  const [acik, setAcik] = useState(false);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  function kaydet(formData: FormData) {
    startTransition(async () => {
      const res = await setInvoiceExchangeRate(invoiceId, Number(formData.get("exchangeRate") ?? 0));
      if (!res.ok) {
        showToast(res.error ?? "Kur kaydedilemedi.", "error");
        return;
      }
      setAcik(false);
      showToast("Kur kaydedildi.", "success");
      if (res.muhasebeUyarisi) showToast(`Muhasebe fişi kesilemedi: ${res.muhasebeUyarisi}`, "error");
    });
  }

  if (acik) {
    return (
      <form action={kaydet} className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <KurAlani
            currency={currency}
            yon={satis ? "alis" : "satis"}
            defaultValue={rate}
            className="erp-field w-full rounded-md px-2 py-1.5 text-sm outline-none"
          />
        </div>
        <button type="submit" disabled={pending} className="erp-btn-primary px-3 py-1.5 text-xs disabled:opacity-60">
          Kaydet
        </button>
      </form>
    );
  }
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">Kur (1 {currency}):</span>
      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-text)]">
        {rate ? (
          `${rate.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} TL`
        ) : (
          <span className="text-amber-600 dark:text-amber-400">Girilmemiş</span>
        )}
        {!locked && (
          <button
            type="button"
            onClick={() => setAcik(true)}
            title="Kuru değiştir"
            className="rounded p-1 text-slate-400 transition hover:text-sky-600 dark:hover:text-sky-400"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </span>
    </div>
  );
}
