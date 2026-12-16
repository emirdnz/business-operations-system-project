"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, Printer, Settings, Wrench } from "lucide-react";
import Link from "next/link";
import ManageProductionDrawer from "./ManageProductionDrawer";
import CancelWorkOrderButton from "./CancelWorkOrderButton";
import { deleteWorkOrder } from "./actions";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { Trash2 } from "lucide-react";

export default function WorkOrderActionMenu({
  workOrder,
  machineOpts,
  employeeOpts,
  sessionRole
}: {
  workOrder: any;
  machineOpts: any;
  employeeOpts: any;
  sessionRole?: string;
}) {
  const [open, setOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [isDeleting, setIsDeleting] = useState(false);

  const canDelete = sessionRole?.toUpperCase() === "ADMIN";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        buttonRef.current &&
        menuRef.current &&
        !buttonRef.current.contains(event.target as Node) &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleScroll() {
      setOpen(false);
    }

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("scroll", handleScroll, { passive: true });
      
      const tableContainer = buttonRef.current?.closest(".overflow-x-auto");
      if (tableContainer) {
        tableContainer.addEventListener("scroll", handleScroll, { passive: true });
      }

      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        window.removeEventListener("scroll", handleScroll);
        if (tableContainer) {
          tableContainer.removeEventListener("scroll", handleScroll);
        }
      };
    }
  }, [open]);

  useEffect(() => {
    if (open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + window.scrollY + 6,
        left: rect.right + window.scrollX - 288,
      });
    }
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => setOpen(!open)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-sky-600 focus:outline-none focus:ring-2 focus:ring-zinc-500/50 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-sky-400"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {mounted && open && typeof document !== "undefined" && createPortal(
        <div 
          ref={menuRef}
          className="absolute z-[9999] w-72 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-800 dark:shadow-black/60"
          style={{ top: menuPos.top, left: menuPos.left }}
        >
          <div className="px-1 py-1">
            <Link
              href={`/modul/is-emri/${workOrder.id}`}
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Settings className="h-4 w-4 text-violet-500" />
              <span>Şef Görünümü (Düzenle & Detaylar)</span>
            </Link>
          </div>

          <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />

          <div className="px-1 py-1">
            <button
              onClick={() => {
                setOpen(false);
                setDrawerOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Wrench className="h-4 w-4 text-emerald-500" />
              <span>Operatör Paneli (Sahadan Bildir)</span>
            </button>
          </div>

          <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />

          <div className="px-1 py-1">
            <a
              href={`/api/work-orders/${workOrder.id}/print`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Printer className="h-4 w-4 text-sky-500" />
              <span>İş Emrini Yazdır</span>
            </a>
          </div>

          <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />

          <div className="px-1 py-1" onClick={() => setOpen(false)}>
            <CancelWorkOrderButton 
               id={workOrder.id} 
               workOrderNo={workOrder.workOrderNo} 
               isMenuItem={true}
            />
          </div>

          {canDelete && (
            <>
              <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />
              <div className="px-1 py-1">
                <button
                  disabled={isDeleting}
                  onClick={async () => {
                    setOpen(false);
                    const ok = await confirm({
                      title: "İş Emri Silme",
                      message: "Bu iş emrini silmek istediğinize emin misiniz?",
                      confirmLabel: "Sil",
                      tone: "danger"
                    });
                    if (!ok) return;
                    setIsDeleting(true);
                    const res = await deleteWorkOrder(workOrder.id);
                    setIsDeleting(false);
                    if (res?.ok) showToast("İş emri silindi", "success");
                    else showToast(res?.error || "Hata", "error");
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Sil (Arşivle)</span>
                </button>
              </div>
            </>
          )}

        </div>,
        document.body
      )}

      {drawerOpen && (
        <ManageProductionDrawer
          workOrder={workOrder}
          machines={machineOpts}
          employees={employeeOpts}
          onClose={() => setDrawerOpen(false)}
          sessionRole={sessionRole}
        />
      )}
    </>
  );
}
