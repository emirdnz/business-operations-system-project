"use client";

import { useState } from "react";
import { PackageOpen, ChevronDown, ChevronUp, ShieldCheck, Printer } from "lucide-react";
import { qcResult, defectType } from "@/lib/constants";
import { Badge } from "@/components/Badge";
import QcActionMenu from "./QcActionMenu";

function fmtDate(d: Date | string) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(d));
}

export default function QualityCheckList({ checks, orderPartyNames, canEdit }: { checks: any[], orderPartyNames: Record<string, string>, canEdit: boolean }) {
  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});

  const toggleOrder = (orderId: string) => {
    setExpandedOrders(prev => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const orderGroups: Record<string, { orderId: string, orderNo: string, customer?: string, checks: any[] }> = {};
  const unlinkedChecks: any[] = [];

  checks.forEach(c => {
    if (c.order) {
      if (!orderGroups[c.order.id]) {
        orderGroups[c.order.id] = {
          orderId: c.order.id,
          orderNo: c.order.orderNo,
          customer: orderPartyNames[c.order.id],
          checks: []
        };
      }
      orderGroups[c.order.id].checks.push(c);
    } else {
      unlinkedChecks.push(c);
    }
  });

  return (
    <div className="space-y-6">
      {Object.values(orderGroups).map(group => {
        const isExpanded = expandedOrders[group.orderId];
        return (
          <div key={group.orderId} className="erp-card rounded-2xl overflow-hidden border-emerald-500/20">
            <div 
              className="flex cursor-pointer items-center justify-between bg-emerald-50/50 p-5 hover:bg-emerald-50 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/20 transition"
              onClick={() => toggleOrder(group.orderId)}
            >
              <div className="flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
                    Sipariş: {group.orderNo}
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">
                      {group.checks.length} KONTROL KAYDI
                    </span>
                  </h3>
                  {group.customer && <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">{group.customer}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <a 
                  href={`/api/kalite/order/${group.orderId}/pdf`} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="p-2 text-emerald-600 hover:text-emerald-700 erp-btn-secondary rounded-md border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition" 
                  title="Tümünü Yazdır" 
                  onClick={(e) => e.stopPropagation()}
                >
                  <Printer className="h-4 w-4" />
                </a>
                {isExpanded ? <ChevronUp className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
              </div>
            </div>
            
            {isExpanded && (
              <div className="border-t border-slate-100 p-0 dark:border-white/[0.04]">
                <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.02] dark:text-slate-500">
                    <tr>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Fiş No</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Tarih</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Kalem</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Sonuç</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Hata Tipi</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Fire</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Ölçüm</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium">Kontrolör</th>
                      <th className="whitespace-nowrap px-5 py-3 font-medium text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {group.checks.map((c) => {
                      const r = qcResult(c.result);
                      const d = c.defectType ? defectType(c.defectType) : null;
                      return (
                        <tr key={c.id} className="group transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                          <td className="whitespace-nowrap px-5 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{c.qualityNo ?? "—"}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-slate-500 dark:text-slate-400">{fmtDate(c.date)}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-slate-700 dark:text-slate-300 font-medium">
                            {c.orderItem ? c.orderItem.description : "—"}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3"><Badge className={r.badge}>{r.label}</Badge></td>
                          <td className="whitespace-nowrap px-5 py-3">{d ? <Badge className={d.badge}>{d.label}</Badge> : <span className="text-slate-300">—</span>}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400">{c.scrapCount > 0 ? c.scrapCount : "—"}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500 dark:text-slate-400">{c.measurement ?? "—"}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400">{c.inspector ?? "—"}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right">
                            <div className="flex items-center justify-end gap-2 opacity-100">
                              <QcActionMenu check={c} canEdit={canEdit} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
</div>
              </div>
            )}
          </div>
        );
      })}

      {unlinkedChecks.length > 0 && (
        <div className="erp-card rounded-2xl overflow-hidden">
          <div className="border-b border-[var(--color-panel-border)] erp-inset px-5 py-4">
            <h3 className="font-semibold text-slate-800 dark:text-zinc-100">Siparişe Bağlı Olmayan Kontroller</h3>
          </div>
          <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.02] dark:text-slate-500">
              <tr>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Tarih</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Sonuç</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Hata Tipi</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Fire</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Ölçüm</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium">Kontrolör</th>
                <th className="whitespace-nowrap px-5 py-3 font-medium text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {unlinkedChecks.map((c) => {
                const r = qcResult(c.result);
                const d = c.defectType ? defectType(c.defectType) : null;
                return (
                  <tr key={c.id} className="group transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500 dark:text-slate-400">{fmtDate(c.date)}</td>
                    <td className="whitespace-nowrap px-5 py-3"><Badge className={r.badge}>{r.label}</Badge></td>
                    <td className="whitespace-nowrap px-5 py-3">{d ? <Badge className={d.badge}>{d.label}</Badge> : <span className="text-slate-300">—</span>}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400">{c.scrapCount > 0 ? c.scrapCount : "—"}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500 dark:text-slate-400">{c.measurement ?? "—"}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600 dark:text-slate-400">{c.inspector ?? "—"}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-100">
                        <QcActionMenu check={c} canEdit={canEdit} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
</div>
        </div>
      )}

      {Object.keys(orderGroups).length === 0 && unlinkedChecks.length === 0 && (
        <div className="erp-card rounded-2xl border-dashed p-12 text-center text-slate-500 dark:text-[var(--color-text-muted)]">
          Henüz kalite kontrol kaydı yok.
        </div>
      )}
    </div>
  );
}
