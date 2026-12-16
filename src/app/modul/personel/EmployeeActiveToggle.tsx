"use client";

import { useTransition } from "react";
import { toggleEmployeeActive } from "./actions";

export default function EmployeeActiveToggle({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await toggleEmployeeActive(id, !active);
        });
      }}
      className={`rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-50 ${
        active
          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
      }`}
    >
      {active ? "Aktif" : "Pasif"}
    </button>
  );
}
