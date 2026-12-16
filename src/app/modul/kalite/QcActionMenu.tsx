"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, Printer, Trash2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { deleteQualityCheck } from "./actions";
import EditQualityCheckModal from "./EditQualityCheckModal";

export default function QcActionMenu({
  check,
  canEdit
}: {
  check: any;
  canEdit: boolean;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [isDeleting, setIsDeleting] = useState(false);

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
        left: rect.right + window.scrollX - 224,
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
          className="absolute z-[9999] w-56 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-800 dark:shadow-black/60"
          style={{ top: menuPos.top, left: menuPos.left }}
        >
          <div className="px-1 py-1">
            <a
              href={`/api/kalite/${check.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Printer className="h-4 w-4 text-sky-500" />
              <span>Yazdır</span>
            </a>
          </div>

          {canEdit && (
            <>
              <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />
              <div className="px-1 py-1" onClick={() => setOpen(false)}>
                <EditQualityCheckModal check={check} isMenuItem={true} />
              </div>
              <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />
              <div className="px-1 py-1">
                <button
                  disabled={isDeleting}
                  onClick={async () => {
                    setOpen(false);
                    const ok = await confirm({
                      title: "Kayıt Silme",
                      message: "Bu kalite kontrol kaydını silmek istediğinize emin misiniz? Yapılan stok hareketleri geri alınacaktır.",
                      confirmLabel: "Sil",
                      tone: "danger"
                    });
                    if (!ok) return;
                    setIsDeleting(true);
                    const res = await deleteQualityCheck(check.id);
                    setIsDeleting(false);
                    if (res?.ok) showToast("Kalite kontrol kaydı silindi", "success");
                    else showToast(res?.error || "Hata", "error");
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Kalıcı Olarak Sil</span>
                </button>
              </div>
            </>
          )}
        </div>,
        document.body
      )}
    </>
  );
}
