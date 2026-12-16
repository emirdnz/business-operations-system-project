"use client";

import { useTransition, useOptimistic } from "react";
import { INVOICE_STATUS, invoiceStatus } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { updateInvoiceStatus } from "./actions";

export default function InvoiceStatusSelect({
  id,
  value,
}: {
  id: string;
  value: string;
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(
    value,
    (state, newStatus: string) => newStatus
  );

  const allowed = (s: string) => s === value || value === "TASLAK" || (value === "KESILDI" && s === "IPTAL");

  return (
    <select
      value={optimisticStatus}
      disabled={pending || value === "IPTAL"}
      onChange={async (e) => {
        const next = e.target.value;
        const warn =
          next === "KESILDI"
            ? "Fatura kesilecek. Kesildikten sonra kalemler değiştirilemez. Devam edilsin mi?"
            : next === "IPTAL"
              ? "Fatura iptal edilecek; bu geri alınamaz. Muhasebe fişi varsa ters kaydı kesilir, irsaliyeler yeniden faturalanabilir olur. Devam edilsin mi?"
              : null;
        if (
          warn &&
          !(await confirm({
            title: next === "IPTAL" ? "Fatura iptal edilsin mi?" : "Fatura kesilsin mi?",
            message: warn,
            confirmLabel: next === "IPTAL" ? "İptal Et" : "Kes",
            cancelLabel: "Vazgeç",
            tone: next === "IPTAL" ? "danger" : "warning",
          }))
        ) {
          return;
        }
        startTransition(async () => {
          setOptimisticStatus(next);
          try {
            const res = await updateInvoiceStatus(id, next);
            if (res?.ok) {
              showToast(`Belge durumu: ${invoiceStatus(next).label}`, "success");
              if (res.muhasebeUyarisi) {
                showToast(`Muhasebe fişi kesilemedi: ${res.muhasebeUyarisi}`, "error");
              }
            } else {
              setOptimisticStatus(value);
              showToast(res?.error ?? "Durum güncellenemedi.", "error");
            }
          } catch {
            setOptimisticStatus(value);
            showToast("Durum güncellenemedi.", "error");
          }
        });
      }}
      className="erp-field px-2 py-1 text-xs disabled:opacity-50"
    >
      {INVOICE_STATUS.map((s) => (
        <option key={s.value} value={s.value} disabled={!allowed(s.value)}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
