"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { linkInvoiceToOrder } from "../actions";
import { useToast } from "@/components/ToastProvider";
import { FormHint, FieldHint } from "@/components/FormHint";
import { ERP_BTN_PRIMARY, ERP_FIELD } from "@/lib/ui-classes";

type OrderOpt = { id: string; label: string };

export default function InvoiceOrderLinker({
  invoiceId,
  currentOrderId,
  orders,
}: {
  invoiceId: string;
  currentOrderId: string | null;
  orders: OrderOpt[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [savedOrderId, setSavedOrderId] = useState(currentOrderId ?? "");
  const [orderId, setOrderId] = useState(currentOrderId ?? "");
  const [pending, startTransition] = useTransition();

  const savedLabel = orders.find((o) => o.id === savedOrderId)?.label ?? null;
  const changed = orderId !== savedOrderId;

  const buttonLabel = !changed
    ? savedOrderId
      ? "Bağlantı güncel"
      : "Sipariş seçin"
    : orderId === ""
      ? "Bağlantıyı Kaldır"
      : savedOrderId
        ? "Bağlantıyı Değiştir"
        : "Siparişe Bağla";

  function save() {
    startTransition(async () => {
      const res = await linkInvoiceToOrder(invoiceId, orderId || null);
      if (res.ok) {
        setSavedOrderId(orderId);
        showToast(orderId ? "Sipariş bağlantısı kaydedildi." : "Sipariş bağlantısı kaldırıldı.", "success");
        router.refresh();
      } else {
        showToast(res.error ?? "Bağlantı kaydedilemedi.", "error");
      }
    });
  }

  return (
    <div className="erp-card rounded-xl p-5">
      <h3 className="mb-3 font-semibold text-slate-800 dark:text-[var(--color-heading)]">
        Kâr Merkezi — Sipariş
      </h3>

      {savedOrderId ? (
        <FormHint tone="success">
          Bu fatura <span className="font-semibold">{savedLabel ?? "bir siparişe"}</span> siparişine bağlı.
        </FormHint>
      ) : (
        <FormHint tone="info">
          Bu fatura henüz bir siparişe bağlı değil. Fason/alış faturasını ilgili siparişe bağlarsan o işin
          gerçek maliyeti net kâr raporuna yansır.
        </FormHint>
      )}

      <label className="mt-3 block text-xs font-medium text-slate-500">
        Sipariş
        <select
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          disabled={pending}
          className={`mt-1 ${ERP_FIELD} disabled:opacity-60`}
        >
          <option value="">— Bağlı değil —</option>
          {orders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        disabled={pending || !changed}
        onClick={save}
        className={`${ERP_BTN_PRIMARY} mt-3 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {pending ? "Kaydediliyor…" : buttonLabel}
      </button>

      {!changed && savedOrderId && (
        <FieldHint>Değiştirmek için yukarıdan başka bir sipariş seçin.</FieldHint>
      )}
    </div>
  );
}
