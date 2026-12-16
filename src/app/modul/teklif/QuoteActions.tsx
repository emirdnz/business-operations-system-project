"use client";

import { useState, useTransition, useEffect, useOptimistic } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowRightCircle, FileText, Sheet, Trash2, Pencil, Paperclip, FileImage, XCircle, AlertTriangle, MoreHorizontal, TriangleAlert } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { QUOTE_STATUS } from "@/lib/constants";

const STATUS_SELECT_CLASS: Record<string, string> = {
  TASLAK: "border-slate-300 text-slate-600 dark:border-white/15 dark:text-zinc-300",
  GONDERILDI: "border-sky-300 text-sky-700 dark:border-sky-500/35 dark:text-sky-300",
  REVIZE: "border-amber-300 text-amber-700 dark:border-amber-500/35 dark:text-amber-300",
  KABUL: "border-emerald-300 text-emerald-700 dark:border-emerald-500/35 dark:text-emerald-300",
  RED: "border-rose-300 text-rose-700 dark:border-rose-500/35 dark:text-rose-300",
};
import { updateQuoteStatus, convertToOrder, softDeleteQuote } from "./actions";
import { formatAutoStockToastMessage } from "@/lib/product-stock";
import Modal from "@/components/Modal";

type DrawingItem = {
  id: string;
  productCode: string | null;
  description: string;
  technicalDrawing: string | null;
};

export default function QuoteActions({
  id,
  status,
  items = [],
  orderNo,
  isAdmin,
}: {
  id: string;
  status: string;
  items?: DrawingItem[];
  orderNo?: string | null;
  isAdmin?: boolean;
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(
    status,
    (state, newStatus: string) => newStatus
  );
  const [showDrawingsModal, setShowDrawingsModal] = useState(false);
  const [showLostReasonModal, setShowLostReasonModal] = useState(false);
  const [showOrderWarningModal, setShowOrderWarningModal] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [lostReasonText, setLostReasonText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  const handleSafeDownload = async (base64Data: string, filenameBase: string) => {
    try {
      let extension = "png";
      
      if (base64Data.startsWith("data:")) {
        const mimeType = base64Data.split(';')[0].split(':')[1];
        if (mimeType === "application/pdf") extension = "pdf";
        else if (mimeType === "image/jpeg") extension = "jpg";
        else if (mimeType === "image/png") extension = "png";
      }

      const res = await fetch(base64Data);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filenameBase}.${extension}`;
      
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("İndirme hatası:", error);
    }
  };

  const drawingItems = items.filter((it) => !!it.technicalDrawing);
  const hasDrawings = drawingItems.length > 0;

  return (
    <>
      <div className="flex flex-col items-end gap-2 w-full max-w-[280px]">
        <div className="flex flex-wrap items-center justify-end gap-1.5 w-full">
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
              className="inline-flex items-center justify-center rounded-md erp-btn-secondary p-2"
              title="İşlemler"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-48 z-50 rounded-lg border border-slate-200 bg-[#fff] shadow-sm dark:shadow-none overflow-hidden dark:border-white/[0.08] dark:bg-black">
                <div className="flex flex-col py-1">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      router.push(`/modul/teklif?edit=${id}`);
                      setMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-sky-600 disabled:opacity-50 dark:text-zinc-300 dark:hover:bg-white/[0.04]"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>Düzenle</span>
                  </button>

                  <a
                    href={`/api/quotes/${id}/print`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-white/[0.04]"
                  >
                    <FileText className="h-4 w-4" />
                    <span>PDF İndir</span>
                  </a>

                  <a
                    href={`/api/quotes/${id}/export`}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-emerald-600 dark:text-zinc-300 dark:hover:bg-white/[0.04]"
                  >
                    <Sheet className="h-4 w-4" />
                    <span>Excel İndir</span>
                  </a>

                  {hasDrawings && (
                    <button
                      type="button"
                      onClick={() => { setShowDrawingsModal(true); setMenuOpen(false); }}
                      className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-emerald-600 dark:text-zinc-300 dark:hover:bg-white/[0.04]"
                    >
                      <Paperclip className="h-4 w-4" />
                      <span>Ekli Çizimler</span>
                    </button>
                  )}

                  <div className="h-px w-full bg-slate-100 my-1 dark:bg-white/[0.06]"></div>

                  {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      const ok = await confirm({
                        title: "Teklif silinsin mi?",
                        message: "Bu teklif silinecek. Bu işlem geri alınamaz.",
                        confirmLabel: "Sil",
                        tone: "danger",
                      });
                      if (!ok) return;
                      startTransition(async () => {
                        const res = await softDeleteQuote(id);
                        if (res?.ok) showToast("Teklif silindi", "success");
                        else showToast(res?.error ? `Silinemedi: ${res.error}` : "Silinemedi", "error");
                      });
                    }}
                    disabled={pending}
                    className="inline-flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Sil</span>
                  </button>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={optimisticStatus}
              disabled={pending}
              onChange={(e) => {
              const next = e.target.value;
              if (orderNo && next !== optimisticStatus) {
                setPendingStatus(next);
                setLostReasonText("");
                setShowOrderWarningModal(true);
                return;
              }
              if (next === "RED") {
                setLostReasonText("");
                setShowLostReasonModal(true);
                return;
              }
              startTransition(async () => {
                setOptimisticStatus(next);
                try {
                  const res = await updateQuoteStatus(id, next, undefined);
                  if (res?.ok) {
                    showToast("Teklif durumu güncellendi", "success");
                  } else showToast(res?.error ?? "Güncellenemedi", "error");
                } catch (error) {
                  showToast("Durum güncellenemedi", "error");
                }
              });
            }}
            className={`cursor-pointer rounded-md border bg-white px-2 py-1 text-xs font-medium outline-none transition-colors disabled:opacity-50 dark:bg-zinc-900 ${
              STATUS_SELECT_CLASS[optimisticStatus] ?? STATUS_SELECT_CLASS.TASLAK
            }`}
          >
            {QUOTE_STATUS.map((s) => (
              <option
                key={s.value}
                value={s.value}
                className="bg-white text-slate-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>
        {status === "KABUL" && !orderNo && (
          <div className="w-full flex justify-end">
            <button
              disabled={pending}
              onClick={async () => {
                const ok = await confirm({
                  title: "Siparişe çevrilsin mi?",
                  message: "Bu teklif yeni bir siparişe dönüştürülecek.",
                  confirmLabel: "Siparişe Çevir",
                  tone: "info",
                });
                if (!ok) return;
                startTransition(async () => {
                  const res = await convertToOrder(id);
                  if (res?.ok) {
                    showToast(`Sipariş oluşturuldu: ${res.orderNo}`, "success");
                    const stockMsg = formatAutoStockToastMessage(res.autoStockCards ?? []);
                    if (stockMsg) showToast(stockMsg, "info");
                  } else showToast(res?.error ?? "Hata", "error");
                });
              }}
              className="inline-flex w-full justify-center items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-zinc-100 hover:bg-emerald-500 shadow-sm transition-colors disabled:opacity-50 dark:bg-emerald-500/20 dark:text-emerald-400 dark:hover:bg-emerald-500/30 dark:border dark:border-emerald-500/30"
            >
              <ArrowRightCircle className="h-3.5 w-3.5" /> {pending ? "Siparişe Çevriliyor..." : "Siparişe Çevir"}
            </button>
          </div>
        )}
      </div>
      {showLostReasonModal && (
        <Modal
          isOpen={showLostReasonModal}
          onClose={() => setShowLostReasonModal(false)}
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
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">Teklif Kaybedildi</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Bu işlem teklifi kaybedilmiş olarak işaretler. İleride referans olması için lütfen iptal nedenini belirtin.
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
                  maxLength={300}
                  className={[
                    "w-full min-h-[110px] resize-none rounded-xl px-4 py-3 text-sm",
                    "bg-slate-50 dark:bg-zinc-800/60",
                    "border-2 transition-colors duration-200 outline-none",
                    "placeholder:text-slate-400 dark:placeholder:text-zinc-500",
                    "text-slate-800 dark:text-zinc-100",
                    lostReasonText.trim()
                      ? "border-rose-400 dark:border-rose-500 focus:border-rose-500"
                      : "border-slate-200 dark:border-zinc-700 focus:border-rose-400 dark:focus:border-rose-500",
                  ].join(" ")}
                  placeholder="Örn: Fiyat yüksek bulundu, rakip firma tercih edildi, proje iptal edildi..."
                  value={lostReasonText}
                  onChange={(e) => setLostReasonText(e.target.value)}
                />
                <span
                  className={[
                    "absolute bottom-2.5 right-3 text-[11px] font-mono transition-colors",
                    300 - lostReasonText.length < 30 ? "text-rose-400" : "text-slate-400 dark:text-zinc-500",
                  ].join(" ")}
                >
                  {300 - lostReasonText.length}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowLostReasonModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={!lostReasonText.trim() || pending}
                onClick={() => {
                  startTransition(async () => {
                    setOptimisticStatus("RED");
                    try {
                      const res = await updateQuoteStatus(id, "RED", lostReasonText.trim() || undefined);
                      if (res?.ok) {
                        showToast("Teklif durumu güncellendi", "success");
                        setShowLostReasonModal(false);
                      } else {
                        showToast(res?.error ?? "Güncellenemedi", "error");
                      }
                    } catch (error) {
                      showToast("Durum güncellenemedi", "error");
                    }
                  });
                }}
                className={[
                  "px-5 py-2 rounded-lg text-sm font-semibold text-white transition-all duration-200",
                  "bg-gradient-to-r from-rose-500 to-red-600",
                  "shadow-md shadow-rose-500/20",
                  "hover:from-rose-600 hover:to-red-700 hover:shadow-rose-500/40",
                  "active:scale-95",
                  (!lostReasonText.trim() || pending) ? "opacity-50 pointer-events-none cursor-not-allowed" : ""
                ].join(" ")}
              >
                {pending ? "Kaydediliyor..." : "Kaydet ve Kapat"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showOrderWarningModal && mounted && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl erp-card p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mb-5 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500 shadow-sm ring-4 ring-amber-50/50 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/5">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-slate-800 dark:text-neutral-200">
                Bağlı Sipariş Bulunuyor
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-neutral-400">
                Bu teklife bağlı bir sipariş ({orderNo}) bulunuyor. Durumu değiştirmek istediğinizden emin misiniz? Lütfen nedenini belirtin.
              </p>
            </div>
            
            <div className="mb-6 space-y-3">
              <textarea
                value={lostReasonText}
                onChange={(e) => setLostReasonText(e.target.value)}
                placeholder="Örn: Müşteri fiyat değişikliği istedi, sipariş revize edilecek..."
                className="min-h-[110px] w-full resize-none rounded-xl erp-field p-3.5 text-sm outline-none transition-all placeholder:text-slate-400 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/10 dark:placeholder:text-neutral-600 dark:focus:border-amber-500"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => setShowOrderWarningModal(false)}
                className="flex-1 erp-btn-secondary rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={pending || !lostReasonText.trim()}
                onClick={() => {
                  startTransition(async () => {
                    setOptimisticStatus(pendingStatus);
                    try {
                      const res = await updateQuoteStatus(id, pendingStatus, lostReasonText || undefined);
                      if (res?.ok) {
                        showToast("Teklif durumu güncellendi", "success");
                        setShowOrderWarningModal(false);
                      } else {
                        showToast(res?.error ?? "Güncellenemedi", "error");
                      }
                    } catch (error) {
                      showToast("Durum güncellenemedi", "error");
                    }
                  });
                }}
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-amber-600 hover:shadow-sm dark:shadow-none active:scale-[0.98] disabled:opacity-50"
              >
                {pending ? "Kaydediliyor..." : "Onayla ve Kaydet"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    {showDrawingsModal && mounted && createPortal(
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="w-full max-w-md rounded-2xl erp-card p-6 shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-neutral-800">
            <h3 className="text-sm font-bold text-slate-800 dark:text-neutral-200 flex items-center gap-1.5">
              <Paperclip className="h-4 w-4 text-emerald-600" /> Ekli Çizimler / Teknik Resimler
            </h3>
            <button 
              type="button" 
              onClick={() => setShowDrawingsModal(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-neutral-800 text-xs font-semibold"
            >
              Kapat ✕
            </button>
          </div>
          <div className="mt-4 max-h-[350px] overflow-y-auto space-y-3 pr-1">
            {drawingItems.map((it) => {
              const isImage = it.technicalDrawing?.startsWith("data:image/");
              return (
                <div key={it.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition-all hover:border-slate-200 hover:bg-slate-50 dark:border-neutral-800/80 dark:bg-neutral-950/40 dark:hover:border-neutral-700">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {isImage ? (
                       
                      <img 
                        src={it.technicalDrawing || ""} 
                        alt={it.productCode || "Çizim"} 
                        className="h-10 w-10 rounded-lg object-cover border border-[var(--color-panel-border)] bg-[var(--color-panel)]" 
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400">
                        <FileText className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-700 dark:text-neutral-200">
                        {it.productCode || "Çizim Kodu Yok"}
                      </p>
                      <p className="truncate text-[10px] text-slate-400 dark:text-neutral-400">
                        {it.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSafeDownload(it.technicalDrawing || "", `Cizim_${it.productCode || it.id}`)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-100 active:scale-95 dark:bg-emerald-950/30 dark:text-emerald-400 cursor-pointer"
                  >
                    İndir
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>,
      document.body
    )}
    </>
  );
}
