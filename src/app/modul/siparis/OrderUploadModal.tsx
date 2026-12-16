"use client";

import { useState, useTransition } from "react";
import { FileUp, Loader2, X, FileText } from "lucide-react";
import Modal from "@/components/Modal";
import { uploadOrderAttachment } from "./uploadAction";

interface OrderUploadModalProps {
  orderId: string;
  orderNo: string;
  isOpen: boolean;
  onClose: () => void;
  existingAttachments: { id: string; fileName: string; filePath: string }[];
}

export default function OrderUploadModal({ orderId, orderNo, isOpen, onClose, existingAttachments }: OrderUploadModalProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setSuccess(false);

    const formData = new FormData();
    formData.append("file", file);

    startTransition(async () => {
      try {
        await uploadOrderAttachment(orderId, formData);
        setSuccess(true);
      } catch (err: any) {
        setError(err.message || "Yükleme sırasında hata oluştu.");
      }
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${orderNo} - Çizim / Dosya Yükle`}>
      <div className="flex flex-col gap-5 p-1">
        {existingAttachments.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
            <h4 className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-wide dark:text-zinc-400">Mevcut Dosyalar</h4>
            <div className="flex flex-col gap-2">
              {existingAttachments.map(a => (
                <a 
                  key={a.id}
                  href={a.filePath} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-2 text-sm font-medium text-sky-600 hover:underline dark:text-sky-400 bg-white p-2.5 rounded-lg border border-slate-200 shadow-sm dark:bg-black dark:border-white/10 transition-colors hover:border-sky-300"
                >
                  <FileText className="h-4 w-4" />
                  {a.fileName}
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-white/20 dark:bg-black transition-colors hover:border-sky-400">
          <FileUp className="mx-auto h-8 w-8 text-slate-400 mb-3" />
          <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-zinc-200">Teknik Çizim veya PDF Yükle</h3>
          <p className="text-xs text-slate-500 mb-5">
            {isPending ? "Yükleniyor lütfen bekleyin..." : "Sipariş (iş emri) çıktısında gösterilecek belgeleri buradan yükleyebilirsiniz."}
          </p>
          
          {error && <p className="mb-4 text-xs text-rose-500 font-medium">{error}</p>}
          {success && <p className="mb-4 text-xs text-emerald-500 font-medium">Dosya başarıyla yüklendi!</p>}

          <label className="erp-btn-primary relative cursor-pointer px-5 py-2.5">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            {isPending ? "Yükleniyor..." : "Bilgisayardan Seç"}
            <input 
              type="file" 
              className="absolute inset-0 h-full w-full opacity-0 cursor-pointer" 
              disabled={isPending}
              onChange={handleUpload}
              accept="image/*,.pdf"
            />
          </label>
        </div>

        <div className="flex justify-end mt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 px-5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
          >
            Kapat
          </button>
        </div>
      </div>
    </Modal>
  );
}
