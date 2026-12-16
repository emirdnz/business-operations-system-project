"use client";

import { useTransition } from "react";
import { useToast } from "@/components/ToastProvider";
import { toggleUserActive } from "./actions";

export default function UserActiveToggle({
  id,
  active,
  disabled,
}: {
  id: string;
  active: boolean;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();

  return (
    <button
      disabled={disabled || pending}
      onClick={() =>
        startTransition(async () => {
          const r = await toggleUserActive(id, !active);
          if (!r?.ok) showToast(r?.error ?? "Durum değiştirilemedi.", "error");
        })
      }
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
        active
          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
      }`}
    >
      {active ? "Aktif" : "Pasif"}
    </button>
  );
}
