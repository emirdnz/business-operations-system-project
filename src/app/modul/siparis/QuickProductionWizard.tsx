"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Factory } from "lucide-react";
import ProductionWizardModal from "./ProductionWizardModal";

export default function QuickProductionWizard({
  orderId,
  orderNo,
  orderItems,
  boms,
  machines,
  employees
}: {
  orderId: string;
  orderNo: string;
  orderItems: any[];
  boms: { id: string; label: string; orderId?: string | null }[];
  machines: { id: string; label: string }[];
  employees: { id: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-600 shadow-sm transition hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-400 dark:hover:bg-indigo-500/30"
      >
        <Factory className="h-3.5 w-3.5" />
        Üretime Hazırla
      </button>

      {open && mounted && createPortal(
        <ProductionWizardModal
          orderId={orderId}
          orderNo={orderNo}
          orderItems={orderItems}
          onClose={() => setOpen(false)}
          boms={boms}
          machines={machines}
          employees={employees}
        />,
        document.body
      )}
    </>
  );
}
