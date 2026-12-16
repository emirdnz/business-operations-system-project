"use client";

import { useTransition, useOptimistic } from "react";
import { CUSTOMER_STATUS, customerStatus } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { updateSupplierStatus } from "./actions";

export default function SupplierStatusSelect({
  id,
  value,
}: {
  id: string;
  value: string;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(
    value,
    (state, newStatus: string) => newStatus
  );

  return (
    <select
      value={optimisticStatus}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        startTransition(async () => {
          setOptimisticStatus(next);
          try {
            await updateSupplierStatus(id, next);
            showToast(`Tedarikçi durumu: ${customerStatus(next).label}`, "success");
          } catch (error) {
            showToast("Durum güncellenemedi.", "error");
          }
        });
      }}
      className="erp-field px-2 py-1 text-xs disabled:opacity-50"
    >
      {CUSTOMER_STATUS.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
