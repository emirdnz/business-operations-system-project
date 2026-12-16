"use client";

import { useTransition, useState, useOptimistic } from "react";
import { ORDER_STATUS, orderStatus } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { formatAutoStockToastMessage } from "@/lib/product-stock";
import { updateOrderStatus } from "./actions";
import Modal from "@/components/Modal";
import { XCircle, TriangleAlert } from "lucide-react";

export default function OrderStatusSelect({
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
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const handleStatusChange = (nextStatus: string, reason?: string) => {
    startTransition(async () => {
      setOptimisticStatus(nextStatus);
      const res = await updateOrderStatus(id, nextStatus, reason);
      if (res?.ok) {
        showToast(`Durum: ${orderStatus(nextStatus).label}`, "success");
        const stockMsg = formatAutoStockToastMessage((res as any).autoStockCards ?? []);
        if (stockMsg) showToast(stockMsg, "info");
      } else {
        showToast(res?.error || "Durum güncellenemedi.", "error");
      }
    });
  };

  const MAX = 300;
  const remaining = MAX - cancelReason.length;

  return (
    <>
      <select
        value={optimisticStatus}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          if (next === "IPTAL") {
            setCancelReason("");
            setShowCancelModal(true);
            return;
          }
          handleStatusChange(next);
        }}
        className="erp-field px-2 py-1 text-xs disabled:opacity-50"
      >
        {ORDER_STATUS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>

      {showCancelModal && (
        <Modal
          isOpen={showCancelModal}
          onClose={() => setShowCancelModal(false)}
          title=""
          maxWidth="max-w-[440px]"
        >
          <div className="h-1.5 w-full rounded-t-2xl bg-gradient-to-r from-rose-500 via-red-500 to-orange-400" />

          <div className="px-7 pt-6 pb-7 space-y-5">

            <div className="flex items-center gap-4">
              <div className="relative flex-shrink-0">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 flex items-center justify-center shadow-lg shadow-rose-500/30">
                  <XCircle className="h-6 w-6 text-white" strokeWidth={2.5} />
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-orange-400 flex items-center justify-center">
                  <TriangleAlert className="h-2.5 w-2.5 text-white" />
                </div>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">Siparişi İptal Et</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Bu işlem geri alınamaz. Devam etmek için<br />iptal sebebini belirtmeniz gerekmektedir.
                </p>
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-zinc-700 to-transparent" />

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300 uppercase tracking-wide">
                İptal Sebebi <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <textarea
                  autoFocus
                  maxLength={MAX}
                  className={[
                    "w-full min-h-[110px] resize-none rounded-xl px-4 py-3 text-sm",
                    "bg-slate-50 dark:bg-zinc-800/60",
                    "border-2 transition-colors duration-200 outline-none",
                    "placeholder:text-slate-400 dark:placeholder:text-zinc-500",
                    "text-slate-800 dark:text-zinc-100",
                    cancelReason.trim()
                      ? "border-rose-400 dark:border-rose-500 focus:border-rose-500"
                      : "border-slate-200 dark:border-zinc-700 focus:border-rose-400 dark:focus:border-rose-500",
                  ].join(" ")}
                  placeholder="Örn: Müşteri sipariş kararını değiştirdi, fiyat anlaşmazlığı yaşandı…"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                <span
                  className={[
                    "absolute bottom-2.5 right-3 text-[11px] font-mono transition-colors",
                    remaining < 30 ? "text-rose-400" : "text-slate-400 dark:text-zinc-500",
                  ].join(" ")}
                >
                  {remaining}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim() || pending}
                onClick={() => {
                  setShowCancelModal(false);
                  handleStatusChange("IPTAL", cancelReason.trim());
                }}
                className={[
                  "px-5 py-2 rounded-lg text-sm font-semibold text-white transition-all duration-200",
                  "bg-gradient-to-r from-rose-500 to-red-600",
                  "shadow-md shadow-rose-500/20",
                  "hover:from-rose-600 hover:to-red-700 hover:shadow-rose-500/40",
                  "active:scale-95",
                  "disabled:opacity-40 disabled:pointer-events-none",
                ].join(" ")}
              >
                Siparişi İptal Et
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
