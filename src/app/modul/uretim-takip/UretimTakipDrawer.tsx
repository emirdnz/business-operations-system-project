"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import Drawer from "@/components/Drawer";
import OrderItemDrawingButton from "./OrderItemDrawingButton";
import { useToast } from "@/components/ToastProvider";
import { orderStatus, workOrderStatus, qcResult } from "@/lib/constants";
import { updateOrderStatus } from "@/app/modul/siparis/actions";
import {
  getDaysRemaining,
  stageActionFor,
  type UretimTakipDetail,
  type UretimTakipOrder,
} from "@/lib/production-tracking";
import { getUretimTakipDetail } from "./actions";

const sectionCls =
  "rounded-xl border border-slate-200 bg-white p-3.5 dark:border-white/10 dark:bg-white/[0.03]";
const sectionTitleCls =
  "mb-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-zinc-400";

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("tr-TR");
}

function fmtNum(n: number): string {
  return n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}

const QC_BADGE: Record<string, string> = {
  GECTI: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  REVIZE: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  RED: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export default function UretimTakipDrawer({
  order,
  canEdit,
  onClose,
}: {
  order: UretimTakipOrder | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [detail, setDetail] = useState<UretimTakipDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();

  const orderId = order?.id ?? null;

  useEffect(() => {
    if (!orderId) {
      setDetail(null);
      return;
    }
    let iptal = false;
    setLoading(true);
    setDetail(null);
    getUretimTakipDetail(orderId)
      .then((d) => {
        if (!iptal) setDetail(d);
      })
      .finally(() => {
        if (!iptal) setLoading(false);
      });
    return () => {
      iptal = true;
    };
  }, [orderId]);

  if (!order) return null;

  const durum = orderStatus(order.status);
  const aksiyon = stageActionFor(order);
  const kalanGun = getDaysRemaining(order.dueDate);
  const gecikti = kalanGun !== null && kalanGun < 0 && !["TAMAMLANDI", "TESLIM"].includes(order.status);

  function ilerlet(hedef: string, etiket: string) {
    if (!order) return;
    startTransition(async () => {
      const res = await updateOrderStatus(order.id, hedef);
      if (res?.ok) {
        showToast(`${order.orderNo} → ${etiket}`, "success");
        onClose();
      } else {
        showToast(res?.error || "Durum güncellenemedi.", "error");
      }
    });
  }

  return (
    <Drawer isOpen={!!order} onClose={onClose} title={order.orderNo}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md px-2 py-1 text-[11px] font-bold ${durum.badge}`}>
            {durum.label}
          </span>
          {order.priority === "ACIL" && (
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300">
              Acil
            </span>
          )}
          <span
            className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
              gecikti
                ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
                : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            Termin: {fmtDate(order.dueDate)}
            {kalanGun !== null && (gecikti ? ` · ${Math.abs(kalanGun)} gün gecikti` : ` · ${kalanGun} gün`)}
          </span>
        </div>

        {aksiyon && (
          <div className={sectionCls}>
            <p className={sectionTitleCls}>Sıradaki Adım</p>
            {aksiyon.blockedReason ? (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/25 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-semibold">{aksiyon.label}</strong> için engel:{" "}
                  {aksiyon.blockedReason}
                </span>
              </div>
            ) : !canEdit ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Bu rolde aşama değiştirme yetkiniz yok.
              </p>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => ilerlet(aksiyon.status, aksiyon.label)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {aksiyon.label}
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400 dark:text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Detay yükleniyor…
          </div>
        )}

        {detail && (
          <>
            <div className={sectionCls}>
              <p className={sectionTitleCls}>{detail.party.type}</p>
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                {detail.party.name}
              </p>
              <div className="mt-2 flex flex-col gap-1 text-xs text-slate-600 dark:text-zinc-300">
                {detail.party.contactName && (
                  <span className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {detail.party.contactName}
                  </span>
                )}
                {detail.party.phone && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {detail.party.phone}
                  </span>
                )}
                {detail.party.email && (
                  <span className="flex items-center gap-1.5 break-all">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {detail.party.email}
                  </span>
                )}
              </div>
              {(detail.quoteNo || detail.customerAgreementNo) && (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-white/5 dark:text-zinc-400">
                  {detail.quoteNo && <span>Teklif: <span className="font-mono">{detail.quoteNo}</span></span>}
                  {detail.customerAgreementNo && (
                    <span>Müşteri Sipariş No: <span className="font-mono">{detail.customerAgreementNo}</span></span>
                  )}
                </div>
              )}
            </div>

            <div className={sectionCls}>
              <p className={sectionTitleCls}>Kalemler ({detail.items.length})</p>
              <div className="-mx-1 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-zinc-400">
                      <th className="px-1 py-1.5 font-semibold">Parça</th>
                      <th className="px-1 py-1.5 text-right font-semibold">Adet</th>
                      <th className="px-1 py-1.5 text-right font-semibold">Kalite</th>
                      <th className="px-1 py-1.5 text-right font-semibold">Sevk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {detail.items.map((it) => (
                      <tr key={it.id} className="align-top">
                        <td className="px-1 py-2">
                          <span className="block font-medium text-slate-800 dark:text-zinc-100">
                            {it.description}
                          </span>
                          <span className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-slate-500 dark:text-zinc-400">
                            {it.productCode && <span className="font-mono">{it.productCode}</span>}
                            {it.partyProductCode && (
                              <span className="font-mono text-sky-600 dark:text-sky-400">
                                {it.partyProductCode}
                              </span>
                            )}
                            {it.partLengthMm != null && <span>Boy: {fmtNum(it.partLengthMm)} mm</span>}
                            {it.materialType && <span>{it.materialType}</span>}
                          </span>
                          {it.hasDrawing && <OrderItemDrawingButton orderId={order.id} itemId={it.id} />}
                        </td>
                        <td className="px-1 py-2 text-right font-semibold tabular-nums text-slate-800 dark:text-zinc-100">
                          {fmtNum(it.quantity)}
                        </td>
                        <td className="px-1 py-2 text-right tabular-nums text-slate-600 dark:text-zinc-300">
                          {fmtNum(it.qcApprovedQty)}
                        </td>
                        <td className="px-1 py-2 text-right tabular-nums text-slate-600 dark:text-zinc-300">
                          {fmtNum(it.quantityDelivered)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={sectionCls}>
              <p className={sectionTitleCls}>İş Emirleri ({detail.workOrders.length})</p>
              {detail.workOrders.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Henüz iş emri açılmamış.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {detail.workOrders.map((wo) => {
                    const d = workOrderStatus(wo.status);
                    return (
                      <li
                        key={wo.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-white/[0.04]"
                      >
                        <span className="font-mono font-medium text-slate-700 dark:text-zinc-200">
                          {wo.workOrderNo}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="tabular-nums text-slate-500 dark:text-zinc-400">
                            {fmtNum(wo.producedQty)} üretim
                            {wo.scrapQty > 0 && ` · ${fmtNum(wo.scrapQty)} fire`}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${d.badge}`}>
                            {d.label}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {detail.qualityChecks.length > 0 && (
              <div className={sectionCls}>
                <p className={sectionTitleCls}>Son Kalite Kayıtları</p>
                <ul className="space-y-1.5">
                  {detail.qualityChecks.map((qc) => {
                    const d = qcResult(qc.result);
                    return (
                      <li
                        key={qc.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-white/[0.04]"
                      >
                        <span className="text-slate-600 dark:text-zinc-300">
                          {fmtDate(qc.date)}
                          {qc.inspector && ` · ${qc.inspector}`}
                        </span>
                        <span className="flex items-center gap-2">
                          {qc.approvedQty != null && (
                            <span className="tabular-nums text-slate-500 dark:text-zinc-400">
                              {fmtNum(qc.approvedQty)} adet
                            </span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              QC_BADGE[qc.result] ?? QC_BADGE.GECTI
                            }`}
                          >
                            {d.label}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {detail.notes && (
              <div className={sectionCls}>
                <p className={sectionTitleCls}>Sipariş Notu</p>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                  {detail.notes}
                </p>
              </div>
            )}
          </>
        )}

        <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
          <Link
            href={`/modul/siparis?q=${encodeURIComponent(order.orderNo)}`}
            className="erp-btn-secondary px-3 py-2 text-xs font-semibold"
          >
            Sipariş Kaydı
          </Link>
          <Link href="/modul/is-emri" className="erp-btn-secondary px-3 py-2 text-xs font-semibold">
            <ClipboardList className="h-3.5 w-3.5" />
            İş Emri
          </Link>
          <Link href="/modul/kalite" className="erp-btn-secondary px-3 py-2 text-xs font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Kalite
          </Link>
        </div>
      </div>
    </Drawer>
  );
}
