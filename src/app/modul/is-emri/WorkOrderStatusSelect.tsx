"use client";

import { useTransition, useOptimistic } from "react";
import { WORKORDER_STATUS } from "@/lib/constants";
import { updateWorkOrderStatus } from "./actions";
import { useToast } from "@/components/ToastProvider";

export default function WorkOrderStatusSelect({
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
            await updateWorkOrderStatus(id, next);
          } catch (error) {
            showToast("Durum güncellenemedi.", "error");
          }
        });
      }}
      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 outline-none transition focus:border-zinc-500 disabled:opacity-50 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-200 [&>option]:dark:bg-zinc-900 [&>option]:dark:text-zinc-200"
    >
      {WORKORDER_STATUS.map((s) => (
        <option key={s.value} value={s.value}>{s.label}</option>
      ))}
    </select>
  );
}
