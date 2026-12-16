"use client";

import { useState } from "react";
import { Wrench } from "lucide-react";
import ManageProductionDrawer from "./ManageProductionDrawer";

export default function ManageProductionButton({
  workOrder,
  machines,
  employees,
  isMenuItem,
  sessionRole,
}: {
  workOrder: any;
  machines: any[];
  employees: any[];
  isMenuItem?: boolean;
  sessionRole?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {isMenuItem ? (
        <button
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Wrench className="h-4 w-4 text-emerald-500" />
          <span>Operatör Paneli (Sahadan Bildir)</span>
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-400 dark:hover:bg-indigo-500/30"
        >
          <Wrench className="h-3.5 w-3.5" /> Üretimi Yönet
        </button>
      )}

      {open && (
        <ManageProductionDrawer
          workOrder={workOrder}
          machines={machines}
          employees={employees}
          onClose={() => setOpen(false)}
          sessionRole={sessionRole}
        />
      )}
    </>
  );
}
