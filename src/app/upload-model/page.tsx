"use client";

import { useState, useTransition } from "react";
import MoneyInput from "@/components/MoneyInput";
import Link from "next/link";
import { UploadCloud, CheckCircle2 } from "lucide-react";
import { createLead } from "./actions";
import { useCompanyName } from "@/components/BrandProvider";
import { companyInitials } from "@/lib/company-brand";

export default function UploadModelPage() {
  const companyName = useCompanyName();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createLead(formData);
      if (res?.ok) {
        setDone(res.orderNo ?? "");
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100";

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-100 to-slate-200">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            {companyName && (
              <div data-no-translate className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-blue-700 text-sm font-bold text-zinc-100">
                {companyInitials(companyName)}
              </div>
            )}
            <span data-no-translate className="font-semibold text-slate-800">{companyName}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-6 py-12">
        {done ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              Talebiniz alındı!
            </h1>
            <p className="mt-2 text-slate-500">
              Talebiniz <span className="font-mono font-medium text-slate-700">{done}</span> numarasıyla
              sistemimize kaydedildi. Ekibimiz en kısa sürede sizinle iletişime geçecek.
            </p>
            <button
              onClick={() => setDone(null)}
              className="mt-6 rounded-lg bg-sky-600 px-5 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700"
            >
              Yeni Talep Gönder
            </button>
            <div className="mt-4">
              <Link href="/modul/web-entegrasyonu" className="text-xs text-slate-400 underline">
                (Yönetim: gelen talepleri gör)
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <UploadCloud className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Teklif / Model Talebi</h1>
                <p className="text-sm text-slate-500">
                  Parça talebinizi iletin, size özel teklif hazırlayalım.
                </p>
              </div>
            </div>

            <form action={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-600">
                Firma Adı *
                <input name="companyName" required className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Yetkili Kişi
                <input name="contactName" className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-sm font-medium text-slate-600">
                E-posta
                <input name="email" type="email" className={`mt-1 ${inputCls}`} />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Telefon
                <input name="phone" className={`mt-1 ${inputCls}`} />
              </label>
              <label className="sm:col-span-2 text-sm font-medium text-slate-600">
                Proje / Parça Açıklaması *
                <textarea
                  name="projectDesc"
                  required
                  rows={4}
                  placeholder="Üretilmesini istediğiniz parçayı, malzeme ve adet bilgisini yazın..."
                  className={`mt-1 ${inputCls}`}
                />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Tahmini Adet
                <MoneyInput name="quantity" maxVal={1000000} placeholder="0" className={`mt-1 ${inputCls}`} />
              </label>

              {error && (
                <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
                  {error}
                </p>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="w-full rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60"
                >
                  {pending ? "Gönderiliyor..." : "Talebi Gönder"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
