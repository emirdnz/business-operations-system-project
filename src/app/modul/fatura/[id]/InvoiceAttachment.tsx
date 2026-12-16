"use client";

import { useState, useTransition } from "react";
import { FileUp, FileText, Loader2, Check } from "lucide-react";
import { uploadInvoiceAttachment } from "./uploadAction";

export default function InvoiceAttachment({ invoiceId, attachmentPath }: { invoiceId: string, attachmentPath: string | null }) {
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
        await uploadInvoiceAttachment(invoiceId, formData);
        setSuccess(true);
      } catch (err: any) {
        setError(err.message || "Yükleme sırasında hata oluştu.");
      }
    });
  };

  return (
    <div className="erp-card rounded-xl p-5">
      <h3 className="mb-4 font-semibold text-slate-800 dark:text-[var(--color-heading)] flex items-center gap-2">
        <FileText className="h-4 w-4" />
        Fatura Belgesi (PDF/Resim)
      </h3>
      
      {attachmentPath ? (
        <div className="flex flex-col gap-3">
          <a 
            href={attachmentPath} 
            target="_blank" 
            rel="noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            <FileText className="h-5 w-5" />
            Mevcut Belgeyi Görüntüle
          </a>
          <p className="text-xs text-slate-500">Yeni belge yükleyerek eskisini değiştirebilirsiniz.</p>
        </div>
      ) : (
        <p className="mb-4 text-sm text-slate-500">Sisteme henüz fiziki veya e-fatura kopyası yüklenmemiş.</p>
      )}

      <div className="mt-4 flex items-center gap-4">
        <label className="relative cursor-pointer flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          {isPending ? "Yükleniyor..." : "Belge Yükle"}
          <input 
            type="file" 
            accept="application/pdf,image/png,image/jpeg" 
            className="hidden" 
            onChange={handleUpload}
            disabled={isPending}
          />
        </label>
        {success && <span className="flex items-center gap-1 text-xs text-emerald-600"><Check className="h-3 w-3" /> Yüklendi</span>}
      </div>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  );
}
