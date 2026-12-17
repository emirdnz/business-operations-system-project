"use client";

import { useState, useTransition } from "react";
import MoneyInput from "@/components/MoneyInput";
import { useModalState } from "@/hooks/useModalState";
import { Plus, Building2, PackageOpen, FileText, CheckCircle, ClipboardList } from "lucide-react";
import Modal from "@/components/Modal";
import { createComplaint } from "./actions";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import { type CariPartyOption } from "@/lib/quote-party";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD } from "@/lib/ui-classes";

export type ComplaintOrderOption = {
  id: string;
  orderNo: string;
  customerId: string | null;
  createdAt: string;
  status: string;
};

export default function NewComplaintForm({
  customers = [],
  orders = [],
}: {
  customers?: CariPartyOption[];
  orders?: ComplaintOrderOption[];
}) {
  const { openModal, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [customerId, setCustomerId] = useState("");
  const [orderId, setOrderId] = useState("");

  const customerOrders = customerId ? orders.filter((o) => o.customerId === customerId) : [];

  function handleCustomerChange(value: string) {
    setCustomerId(value);
    setOrderId("");
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createComplaint(formData);
      if (res?.ok) closeAfterSave();
      else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button
        onClick={openModal}
        className={`${ERP_BTN_PRIMARY} gap-2 rounded-full px-6 py-2.5`}
      >
        <Plus className="h-4 w-4" />
        Yeni Kayıt Oluştur
      </button>

      <Modal {...modalProps} title="Yeni Şikâyet / İade Kaydı">
        <form action={handleSubmit} className="flex flex-col gap-6 p-1" {...formProps}>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="col-span-1 sm:col-span-2 space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-zinc-300">
                <Building2 className="h-4 w-4 text-sky-500" />
                Müşteri / Cari Seçimi <span className="text-rose-500">*</span>
              </label>
              <SearchableCariSelect formBinding="customerId" parties={customers} value={customerId} onChange={handleCustomerChange} />
            </div>

            <div className="col-span-1 sm:col-span-2 space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-zinc-300">
                <ClipboardList className="h-4 w-4 text-sky-500" />
                İlgili Sipariş <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">(Opsiyonel)</span>
              </label>
              <select
                name="orderId"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                disabled={!customerId}
                className={`${ERP_FIELD} disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <option value="">
                  {!customerId
                    ? "Önce müşteri seçin"
                    : customerOrders.length === 0
                    ? "Bu müşteriye ait sipariş bulunamadı"
                    : "Sipariş seçin (opsiyonel)"}
                </option>
                {customerOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNo} — {new Date(o.createdAt).toLocaleDateString("tr-TR")} ({o.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-zinc-300">
                <FileText className="h-4 w-4 text-sky-500" />
                Şikâyet Nedeni / Parça <span className="text-rose-500">*</span>
              </label>
              <input
                name="issue"
                required
                placeholder="Örn: Hatalı Ölçü, Paslanma vb."
                className={ERP_FIELD}
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-zinc-300">
                <PackageOpen className="h-4 w-4 text-sky-500" />
                Hatalı Parça Miktarı <span className="text-rose-500">*</span>
              </label>
              <MoneyInput
                name="quantity"
                maxVal={1000000}
                required
                placeholder="Örn: 150"
                className={ERP_FIELD}
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-zinc-300">
                <CheckCircle className="h-4 w-4 text-sky-500" />
                Kayıt Durumu
              </label>
              <select name="status" defaultValue="İncelemede" className={ERP_FIELD}>
                <option value="İncelemede">İncelemede</option>
                <option value="Çözüldü">Çözüldü</option>
                <option value="İade Kabul">İade Kabul</option>
              </select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                Alınan Aksiyon / Karar
              </label>
              <textarea
                name="actionTaken"
                rows={3}
                placeholder="Yapılan işlemleri buraya detaylı olarak yazabilirsiniz..."
                className={`${ERP_FIELD} resize-none`}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-3 border-t border-slate-100 pt-6 dark:border-white/10">
            <button
              type="button"
              onClick={() => void requestClose()}
              className={`${ERP_BTN_SECONDARY} px-5 py-2.5`}
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={pending}
              className={`${ERP_BTN_PRIMARY} px-8 py-2.5 disabled:pointer-events-none disabled:opacity-70`}
            >
              {pending ? "Oluşturuluyor..." : "Kaydı Tamamla"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}