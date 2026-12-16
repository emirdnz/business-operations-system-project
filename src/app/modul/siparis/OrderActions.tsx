"use client";

import { useState, useEffect, useTransition } from "react";
import { createPortal } from "react-dom";
import {
  Pencil,
  Trash2,
  Factory,
  FileText,
  Sheet,
  Paperclip,
  Calculator,
  FileCode,
  Download,
  MoreHorizontal,
  FileUp
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { softDeleteOrder } from "./actions";
import {
  ORDER_STATUS,
  ORDER_SOURCE,
  ORDER_PRIORITY,
  CURRENCIES,
} from "@/lib/constants";
import CreateWorkOrderForm from "./CreateWorkOrderForm";
import EditOrderForm from "./EditOrderForm";
import OrderUploadModal from "./OrderUploadModal";
import type { CariPartyOption } from "@/lib/quote-party";
import type { CustomerPartOption } from "@/components/StockCombobox";
import type { ProductStockOption } from "./QuickProductStockButton";

export type OrderRow = {
  id: string;
  orderNo: string;
  partyType: string;
  customerId: string | null;
  supplierId: string | null;
  dealContacts: {
    customerContactId: string | null;
    freeTextName: string | null;
    isPrimary: boolean;
    customerContact: { name: string; title: string | null } | null;
  }[];
  status: string;
  source: string;
  priority: string;
  currency: string;
  totalAmount: number;
  dueDate: string;
  notes: string;
  noteTags?: string[];
  description: string;
  quantity: number;
  unitPrice: number;
  createdAt: string;
  items: {
    id: string;
    lineNo?: number;
    description: string;
    productCode: string;
    partyProductCode?: string;
    materialType: string;
    materialId: string;
    quantity: number;
    unitPrice: number;
    partLength?: number;
    processingTime?: number;
    materialChart?: number;
  }[];
  attachments: { id: string; fileName: string; filePath: string }[];
};

export default function OrderActions({
  order,
  parties,
  productStocks,
  customerParts = [],
  employees,
  machines,
  boms,
  isAdmin,
}: {
  order: OrderRow;
  parties: CariPartyOption[];
  productStocks: ProductStockOption[];
  customerParts?: CustomerPartOption[];
  employees?: { id: string; label: string }[];
  machines?: { id: string; label: string }[];
  boms?: { id: string; label: string; orderId?: string | null }[];
  isAdmin?: boolean;
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [woOpen, setWoOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleDelete() {
    const ok = await confirm({
      title: "Sipariş silinsin mi?",
      message: `"${order.orderNo}" siparişi silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: "Sil",
      tone: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await softDeleteOrder(order.id);
      if (res?.ok) showToast("Sipariş silindi", "success");
      else showToast(res?.error ?? "Silinemedi", "error");
    });
  }

  return (
    <>
      <div 
        className="relative inline-block text-left"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setMenuOpen(false);
          }
        }}
      >
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.03] transition-colors shadow-sm"
          title="İşlemler"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-full mt-1.5 w-48 z-50 rounded-lg border border-slate-200 bg-[#fff] shadow-sm dark:shadow-none ring-1 ring-black/5 overflow-hidden dark:border-white/10 dark:bg-black dark:shadow-[0_0_40px_rgba(0,0,0,0.8)]">
            <div className="flex flex-col py-1">
              <button
                type="button"
                disabled={pending}
                onClick={() => { setEditing(true); setMenuOpen(false); }}
                className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-sky-600 disabled:opacity-50 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
              >
                <Pencil className="h-4 w-4" />
                <span>Düzenle</span>
              </button>
              
              {order.status !== "IPTAL" && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => { setWoOpen(true); setMenuOpen(false); }}
                  className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-50 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
                >
                  <Factory className="h-4 w-4" />
                  <span>İş Emri Oluştur</span>
                </button>
              )}

              <a
                href={`/api/orders/${order.id}/print`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
              >
                <FileText className="h-4 w-4" />
                <span>Sipariş Formu (PDF)</span>
              </a>

              <a
                href={`/api/orders/${order.id}/export`}
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-emerald-600 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
              >
                <Sheet className="h-4 w-4" />
                <span>Excel İndir</span>
              </a>

              <button
                type="button"
                onClick={() => { setUploadOpen(true); setMenuOpen(false); }}
                className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-sky-600 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
              >
                <FileUp className="h-4 w-4" />
                <span>Dosya / Çizim Yükle</span>
              </button>

              {order.attachments.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const att = order.attachments[0];
                    if (att.filePath.startsWith("data:")) {
                      const parts = att.filePath.split(',');
                      if (parts.length < 2) return;
                      const mime = parts[0].match(/:(.*?);/)?.[1] || 'application/octet-stream';
                      const bstr = atob(parts[1]);
                      let n = bstr.length;
                      const u8arr = new Uint8Array(n);
                      while (n--) { u8arr[n] = bstr.charCodeAt(n); }
                      const blob = new Blob([u8arr], { type: mime });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = att.fileName;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    } else {
                      window.open(att.filePath, '_blank');
                    }
                    setMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-amber-600 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
                >
                  <Download className="h-4 w-4" />
                  <span>Ekleri İndir</span>
                </button>
              )}

              <div className="h-px w-full bg-slate-100 my-1 dark:bg-white/[0.06]"></div>

              {isAdmin && (
              <button
                type="button"
                onClick={(e) => { handleDelete(); setMenuOpen(false); }}
                disabled={pending}
                className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-zinc-800/80"
              >
                <Trash2 className="h-4 w-4" />
                <span>Sil</span>
              </button>
              )}
            </div>
          </div>
        )}
      </div>

      {editing && mounted && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/50 p-4">
          <EditOrderForm 
            order={order} 
            parties={parties}
            productStocks={productStocks}
            customerParts={customerParts}
            onClose={() => setEditing(false)} 
          />
        </div>,
        document.body
      )}

      {woOpen && mounted && createPortal(
        <CreateWorkOrderForm
          orderId={order.id}
          orderNo={order.orderNo}
          onClose={() => setWoOpen(false)}
          machines={machines || []}
          employees={employees || []}
          boms={boms || []}
        />,
        document.body
      )}

      {mounted && uploadOpen && createPortal(
        <OrderUploadModal
          orderId={order.id}
          orderNo={order.orderNo}
          isOpen={uploadOpen}
          onClose={() => setUploadOpen(false)}
          existingAttachments={order.attachments}
        />,
        document.body
      )}
    </>
  );
}
