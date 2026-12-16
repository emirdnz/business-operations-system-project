"use client";

import { useState, useTransition, useMemo } from "react";
import {
  Truck,
  Package,
  CheckCircle2,
  FileText,
  Ban,
  MapPin,
  User,
  Phone,
  Hash,
  Ship,
} from "lucide-react";
import { Badge, BadgeCritical } from "@/components/Badge";
import Modal from "@/components/Modal";
import PhoneInput from "@/components/PhoneInput";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { createDeliveryNote, cancelDeliveryNote } from "./actions";
import { FINISHED_PRODUCT_STOCK_CATEGORY } from "@/lib/delivery-logistics";
import {
  EXPENSE_FIELDS,
  sumExpenses,
  type ExpenseAmounts,
} from "@/lib/export-expenses";

const fmtTl = (n: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(n);

export type PendingDeliveryRow = {
  id: string;
  orderNo: string;
  party: string;
  createdAt: string;
  statusLabel: string;
  statusBadge: string;
  isOverdue: boolean;
  hasWo: boolean;
  woCount: number;
  dueDate: string;
  dueDateDisplay: string;
  isPartialReady: boolean;
  shippableSummary: string;
  totalRemaining: number;
  totalDelivered: number;
  awaitingQc: number;
  revisionSummary: string | null;
  expenseEstimate: ExpenseAmounts;
  expenseRecorded: ExpenseAmounts;
  expenseSuggestion: ExpenseAmounts;
  deliveryAddress: string;
  items: {
    id: string;
    description: string;
    productCode: string | null;
    quantity: number;
    qcApprovedQty: number;
    quantityDelivered: number;
    shippable: number;
    unit: string;
    materialId: string | null;
    productStockCategory: string | null;
    productStockOnHand: number | null;
  }[];
};

export type DeliveredNoteRow = {
  id: string;
  orderId: string;
  orderNo: string;
  party: string;
  deliveredDate: string;
  deliveryNo: string;
  dueDate: string;
  shippingCompany: string;
  trackingNumber: string;
  qtyTotal: number;
  itemCount: number;
  invoiceId: string | null;
  expenses: ExpenseAmounts;
  canCancel: boolean;
};

export default function DeliveryTabs({
  pendingRows,
  deliveredRows,
}: {
  pendingRows: PendingDeliveryRow[];
  deliveredRows: DeliveredNoteRow[];
}) {
  const [tab, setTab] = useState<"pending" | "delivered">("pending");

  return (
    <div>
      <div className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-800/50">
        <button
          onClick={() => setTab("pending")}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
            tab === "pending"
              ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-700 dark:text-white"
              : "text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          <Package className="h-4 w-4" />
          Sevk Bekleyen
          <span
            className={`ml-1 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
              tab === "pending"
                ? "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300"
                : "bg-slate-200 text-slate-500 dark:bg-zinc-700 dark:text-zinc-400"
            }`}
          >
            {pendingRows.length}
          </span>
        </button>
        <button
          onClick={() => setTab("delivered")}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
            tab === "delivered"
              ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-700 dark:text-white"
              : "text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          Kesilen İrsaliyeler
          <span
            className={`ml-1 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
              tab === "delivered"
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                : "bg-slate-200 text-slate-500 dark:bg-zinc-700 dark:text-zinc-400"
            }`}
          >
            {deliveredRows.length}
          </span>
        </button>
      </div>

      {tab === "pending" && (
        <div className="overflow-x-auto erp-card rounded-2xl">
          <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
              <tr>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">Sipariş</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">Sevk Durumu</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">Miktar</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-center font-medium dark:border-[var(--color-panel-border)]">Termin</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {pendingRows.map((o) => (
                <tr key={o.id} className="align-top transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 dark:border-[var(--color-panel-border)]">
                    <p className="font-medium leading-tight text-slate-800 dark:text-[var(--color-heading)]">{o.party}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-400">{o.orderNo}</p>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 dark:border-[var(--color-panel-border)]">
                    <div className="flex flex-col items-start gap-2">
                      <Badge className={o.statusBadge}>{o.statusLabel}</Badge>
                      {o.isPartialReady && (
                        <Badge className="bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                          Kısmi sevk mümkün
                        </Badge>
                      )}
                      {o.isOverdue && <BadgeCritical>Geciken</BadgeCritical>}
                      {o.revisionSummary && (
                        <span
                          title={`Sipariş revize edildi — ${o.revisionSummary}`}
                          className="inline-flex max-w-[220px]"
                        >
                          <Badge className="truncate bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            Revize: {o.revisionSummary}
                          </Badge>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 text-slate-600 dark:border-[var(--color-panel-border)] dark:text-slate-300">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {o.shippableSummary}
                      </span>
                      {o.totalDelivered > 0 && (
                        <span className="text-xs text-slate-400 dark:text-zinc-500">
                          Teslim edilen: {o.totalDelivered.toLocaleString("tr-TR")} · Kalan:{" "}
                          <b className="text-slate-600 dark:text-slate-300">{o.totalRemaining.toLocaleString("tr-TR")}</b>
                        </span>
                      )}
                      {o.awaitingQc > 0 && (
                        <Badge className="w-fit bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                          Kalan {o.awaitingQc.toLocaleString("tr-TR")} adet kalite onayı bekliyor
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 text-center dark:border-[var(--color-panel-border)]">
                    <span className={o.isOverdue ? "font-medium text-rose-600" : "text-slate-500"}>
                      {o.dueDateDisplay}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 dark:border-[var(--color-panel-border)]">
                    <div className="flex justify-end">
                      <DeliveryNoteModal row={o} />
                    </div>
                  </td>
                </tr>
              ))}
              {pendingRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center text-slate-400">
                    Sevk bekleyen sipariş yok. Kalite onayı sonrası burada listelenir.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "delivered" && (
        <div className="overflow-x-auto erp-card rounded-2xl">
          <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
              <tr>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">İrsaliye No</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">Sipariş</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">Müşteri</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-left font-medium dark:border-[var(--color-panel-border)]">Miktar</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-center font-medium dark:border-[var(--color-panel-border)]">Teslim Tarihi</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-6 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {deliveredRows.map((dn) => (
                <tr key={dn.id} className="align-top transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 dark:border-[var(--color-panel-border)]">
                    <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">{dn.deliveryNo}</span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 font-mono text-xs dark:border-[var(--color-panel-border)]">{dn.orderNo}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 dark:border-[var(--color-panel-border)]">{dn.party}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 text-slate-500 dark:border-[var(--color-panel-border)]">
                    <div>{dn.qtyTotal} adet · {dn.itemCount} kalem</div>
                    {sumExpenses(dn.expenses) > 0 && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-sky-700 dark:text-sky-400">
                        <Ship className="h-3 w-3" />
                        masraf {fmtTl(sumExpenses(dn.expenses))}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 text-center dark:border-[var(--color-panel-border)]">
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {dn.deliveredDate}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-6 py-4 text-right dark:border-[var(--color-panel-border)]">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <a
                        href={`/api/teslimat/${dn.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="erp-btn-secondary text-xs"
                      >
                        <FileText className="h-3.5 w-3.5 text-sky-500" />
                        İrsaliye
                      </a>
                      {dn.canCancel && <CancelDeliveryButton noteId={dn.id} deliveryNo={dn.deliveryNo} />}
                      {dn.invoiceId && (
                        <Badge className="bg-fuchsia-100 text-fuchsia-700">Faturalandı</Badge>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {deliveredRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-slate-400">
                    Henüz teslimat fişi kesilmedi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function DeliveryNoteModal({ row }: { row: PendingDeliveryRow }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const [qtyMap, setQtyMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(row.items.map((i) => [i.id, i.shippable])),
  );

  const shippableItems = row.items.filter((i) => i.shippable > 0);
  const missingMaterialItems = shippableItems.filter(
    (i) => !i.materialId || i.productStockCategory !== FINISHED_PRODUCT_STOCK_CATEGORY,
  );
  const insufficientStock = shippableItems.filter((i) => {
    if (i.productStockOnHand == null) return false;
    const want = qtyMap[i.id] ?? i.shippable;
    return want > i.productStockOnHand + 0.0001;
  });
  const totalToShip = shippableItems.reduce((sum, item) => sum + (qtyMap[item.id] ?? 0), 0);

  const labelCls = "mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400";
  const inputCls =
    "erp-field w-full rounded-lg px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400";

  if (!open) {
    return (
      <button
        disabled={!row.hasWo || row.items.every((i) => i.shippable <= 0)}
        title={
          !row.hasWo
            ? "Önce iş emri oluşturun"
            : row.items.every((i) => i.shippable <= 0)
              ? "Sevk edilebilir miktar yok — kalan miktar için kalite onayı bekleniyor"
              : "Teslimat fişi kes"
        }
        onClick={() => setOpen(true)}
        className="erp-btn-primary text-xs disabled:opacity-50"
      >
        <Truck className="h-3.5 w-3.5" />
        Teslimat Fişi Kes
      </button>
    );
  }

  const estimateTotal = sumExpenses(row.expenseEstimate);
  const recordedTotal = sumExpenses(row.expenseRecorded);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const lines = row.items
      .map((item) => ({
        orderItemId: item.id,
        quantity: Number(qtyMap[item.id] ?? 0),
      }))
      .filter((l) => l.quantity > 0);
    formData.set("itemsJson", JSON.stringify(lines));

    startTransition(async () => {
      const res = await createDeliveryNote(row.id, formData);
      if (res.ok) {
        showToast("Teslimat fişi oluşturuldu ve stok düşüldü", "success");
        setOpen(false);
      } else {
        showToast(res.error ?? "İşlem başarısız", "error");
      }
    });
  }

  return (
    <Modal isOpen={open} onClose={() => setOpen(false)} title="Teslimat Fişi" maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="erp-callout-info">
          <div className="erp-callout-info-icon">
            <Truck className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="erp-callout-info-title font-mono">{row.orderNo}</p>
            <p className="erp-callout-info-body">
              <span className="font-medium">{row.party}</span>
              <span className="mx-1.5 text-sky-400/80">·</span>
              {row.shippableSummary}
            </p>
          </div>
        </div>

        {missingMaterialItems.length > 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/50 dark:bg-rose-900/15">
            <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">
              Mamul stoku bağlı değil
            </p>
            <p className="mt-1 text-xs leading-relaxed text-rose-700 dark:text-rose-400">
              Sevk sırasında <strong>mamul (ürün) deposundan</strong> stok düşülür; hammadde stoku kullanılmaz.
              Stok modülünde kategori <strong>Ürün</strong> ile kayıt oluşturun, sipariş kaleminde{" "}
              <strong>Mamul Stoku</strong> alanından bağlayın.
            </p>
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-500">
              Hammaddeler (çelik, kesici takım vb.) üretim/BOM tarafında tüketilir; müşteriye sevk edilen parça ayrı stoktur.
            </p>
            <ul className="mt-2 space-y-1 text-xs text-rose-700 dark:text-rose-400">
              {missingMaterialItems.map((i) => (
                <li key={i.id} className="font-medium">• {i.description}</li>
              ))}
            </ul>
          </div>
        )}

        {insufficientStock.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-900/15">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">Yetersiz mamul stoku</p>
            <p className="mt-1 text-xs text-amber-800 dark:text-amber-400">
              Sevk miktarı depodaki stoktan fazla. Önce kalite onayı ile stoğa giriş yapılmalı.
            </p>
            <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-400">
              {insufficientStock.map((i) => (
                <li key={i.id}>
                  • {i.description}: depo {i.productStockOnHand} {i.unit}, sevk{" "}
                  {qtyMap[i.id] ?? i.shippable}
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="space-y-3">
          <ModalSectionTitle icon={Package} title="Sevk Kalemleri" />
          <div className="space-y-2.5">
            {shippableItems.map((item) => (
              <div
                key={item.id}
                className="erp-inset rounded-xl p-4 transition-colors hover:border-sky-200/60 dark:hover:border-sky-800/40"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {item.description}
                      </p>
                      {item.productCode && (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {item.productCode}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge className="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 dark:bg-emerald-900/25 dark:text-emerald-300 dark:ring-emerald-800/50">
                        QC {item.qcApprovedQty} {item.unit}
                      </Badge>
                      <Badge className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Sevk {item.quantityDelivered}
                      </Badge>
                      <Badge className="bg-sky-50 text-sky-700 ring-1 ring-sky-200/60 dark:bg-sky-900/25 dark:text-sky-300 dark:ring-sky-800/50">
                        Depoda {item.productStockOnHand ?? "?"} · Max {item.shippable}
                      </Badge>
                    </div>
                  </div>
                  <div className="w-full shrink-0 sm:w-36">
                    <label className={labelCls}>Sevk miktarı</label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={item.shippable}
                        step="any"
                        value={qtyMap[item.id] ?? 0}
                        onChange={(e) =>
                          setQtyMap((m) => ({
                            ...m,
                            [item.id]: Math.min(
                              item.shippable,
                              Math.max(0, Number(e.target.value) || 0),
                            ),
                          }))
                        }
                        className={`${inputCls} pr-12 text-right font-semibold tabular-nums`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                        {item.unit}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <ModalSectionTitle icon={Truck} title="Taşıma Bilgileri" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={labelCls}>
              Araç plakası
              <input name="vehiclePlate" className={inputCls} placeholder="34 ABC 123" maxLength={15} />
            </label>
            <label className={labelCls}>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                Şoför
              </span>
              <input name="driverName" className={inputCls} placeholder="Ad soyad" maxLength={50} />
            </label>
            <div className={`${labelCls} sm:col-span-2`}>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" />
                Şoför telefonu
              </span>
              <PhoneInput name="driverPhone" value="" ariaLabel="Şoför" />
            </div>
            <label className={labelCls}>
              Teslim alan
              <input name="recipientName" className={inputCls} placeholder="Teslim alacak kişi" maxLength={50} />
            </label>
            <label className={labelCls}>
              Kargo firması
              <input name="shippingCompany" className={inputCls} placeholder="Yurtiçi Kargo" maxLength={50} />
            </label>
            <label className={labelCls}>
              <span className="inline-flex items-center gap-1">
                <Hash className="h-3 w-3" />
                Takip no
              </span>
              <input name="trackingNumber" className={inputCls} placeholder="Kargo takip numarası" maxLength={50} />
            </label>
            <label className={`${labelCls} sm:col-span-2`}>
              Müşteri anlaşma no
              <input name="customerAgreementNo" className={inputCls} placeholder="Opsiyonel" maxLength={50} />
            </label>
          </div>
        </section>

        <section className="space-y-3">
          <ModalSectionTitle icon={Ship} title="İhracat & Nakliye Masrafı (TL)" />
          {estimateTotal > 0 && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs dark:border-sky-500/25 dark:bg-sky-500/10">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sky-800 dark:text-sky-300">
                <span>
                  Sipariş tahmini: <b className="tabular-nums">{fmtTl(estimateTotal)}</b>
                </span>
                {recordedTotal > 0 && (
                  <span>
                    Önceki sevkiyatlara girilen: <b className="tabular-nums">{fmtTl(recordedTotal)}</b>
                  </span>
                )}
                <span>
                  Kalan: <b className="tabular-nums">{fmtTl(Math.max(0, estimateTotal - recordedTotal))}</b>
                </span>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-sky-700/80 dark:text-sky-400/70">
                Alanlar kalan tahminle dolu geldi. Elindeki navlun/beyanname faturası
                farklıysa <strong>gerçek tutarı yaz</strong> — masraf sevkiyat başınadır,
                oranlanmaz.
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {EXPENSE_FIELDS.map((f) => (
              <label key={f.key} className={labelCls}>
                {f.label}
                <input
                  name={f.key}
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={row.expenseSuggestion[f.key] || ""}
                  placeholder="0"
                  onFocus={(e) => e.target.select()}
                  className={`${inputCls} text-right tabular-nums`}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <ModalSectionTitle icon={MapPin} title="Teslimat Adresi" />
          <label className={labelCls}>
            Sevk adresi
            <textarea
              name="deliveryAddress"
              rows={2}
              defaultValue={row.deliveryAddress}
              className={`${inputCls} resize-none`}
              placeholder="Teslimat yapılacak adres"
              maxLength={200}
            />
          </label>
        </section>

        <div className="-mx-6 -mb-6 flex flex-col gap-3 border-t border-[var(--color-panel-border)] bg-[var(--color-panel)]/95 px-6 py-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Toplam sevk:{" "}
            <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
              {totalToShip} adet
            </span>
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="erp-btn-secondary"
              disabled={pending}
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={pending || totalToShip <= 0 || missingMaterialItems.length > 0 || insufficientStock.length > 0}
              className="erp-btn-primary min-w-[160px] disabled:opacity-50"
            >
              {pending ? (
                "Kesiliyor..."
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Onayla ve Sevk Et
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function ModalSectionTitle({
  icon: Icon,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-[var(--color-panel-border)] pb-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <h4 className="text-sm font-semibold tracking-tight text-[var(--color-heading)]">{title}</h4>
    </div>
  );
}

function CancelDeliveryButton({ noteId, deliveryNo }: { noteId: string; deliveryNo: string }) {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const confirm = useConfirm();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        if (!(await confirm({ title: "İrsaliye iptal edilsin mi?", message: `${deliveryNo} iptal olur, sevk edilen mal stoğa geri döner.`, confirmLabel: "İptal Et", cancelLabel: "Vazgeç", tone: "danger" }))) return;
        startTransition(async () => {
          const res = await cancelDeliveryNote(noteId);
          if (res.ok) showToast("İrsaliye iptal edildi, stok geri yüklendi.", "success");
          else showToast(res.error ?? "İptal başarısız", "error");
        });
      }}
      className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-400"
    >
      <Ban className="h-3.5 w-3.5" />
      {pending ? "..." : "İptal"}
    </button>
  );
}
