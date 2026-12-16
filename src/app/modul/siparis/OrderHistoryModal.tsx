"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { History, X, CheckCircle, XCircle, Send, Pencil, PlusCircle, Activity, User, ArrowRight, ShieldCheck, Truck } from "lucide-react";

export default function OrderHistoryModal({
  historyJson,
  orderNo,
  deliveryNo,
  qualityNo,
  title = "Sipariş Geçmişi",
  loadHistory,
}: {
  historyJson: any;
  orderNo: string;
  deliveryNo?: string | null;
  qualityNo?: string | null;
  title?: string;
  loadHistory?: () => Promise<any[]>;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loaded, setLoaded] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !loadHistory) return;
    let cancelled = false;
    setLoaded(null);
    setLoadError(false);
    setLoading(true);
    loadHistory()
      .then((rows) => {
        if (!cancelled) setLoaded(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, loadHistory]);

  let history: any[] = [];
  try {
    history = loadHistory ? loaded ?? [] : ((Array.isArray(historyJson) ? historyJson : []) as any[]);
  } catch {}

  const sortedHistory = [...history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const getEventStyle = (action: string) => {
    const lowerAction = action.toLowerCase();
    if (lowerAction.includes("oluştur")) {
      return { icon: PlusCircle, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20" };
    }
    if (lowerAction.includes("onaylandı") || lowerAction.includes("kabul") || lowerAction.includes("siparişe")) {
      return { icon: CheckCircle, color: "text-teal-500", bg: "bg-teal-50 dark:bg-teal-500/10", border: "border-teal-200 dark:border-teal-500/20" };
    }
    if (lowerAction.includes("kaybedildi") || lowerAction.includes("red")) {
      return { icon: XCircle, color: "text-rose-500", bg: "bg-rose-50 dark:bg-rose-500/10", border: "border-rose-200 dark:border-rose-500/20" };
    }
    if (lowerAction.includes("gönderildi")) {
      return { icon: Send, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-500/20" };
    }
    if (lowerAction.includes("revize") || lowerAction.includes("düzenlen")) {
      return { icon: Pencil, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-500/10", border: "border-amber-200 dark:border-amber-500/20" };
    }
    return { icon: Activity, color: "text-slate-500 dark:text-slate-400", bg: "bg-slate-100 dark:bg-neutral-900", border: "border-slate-200 dark:border-neutral-800" };
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-500 transition-colors dark:hover:bg-white/[0.05]"
        title="Geçmiş Kayıtları"
      >
        <History className="h-4 w-4" />
      </button>

      {open && mounted &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-xl rounded-xl border border-slate-100 bg-white shadow-2xl animate-in zoom-in-95 duration-200 dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden flex flex-col max-h-[85vh]">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950/50">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
                    <History className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-neutral-200">
                      {title}
                    </h3>
                    <p className="text-[10px] font-medium text-slate-500 dark:text-neutral-400">
                      {orderNo}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="overflow-y-auto p-4 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-slate-200 dark:scrollbar-thumb-neutral-700">
                <div className="relative space-y-4 before:absolute before:inset-0 before:ml-3 before:-translate-x-px before:h-full before:w-0.5 before:bg-slate-200 dark:before:bg-neutral-800">
                  {sortedHistory.map((evt, idx) => {
                    const dateObj = new Date(evt.date);
                    const dateStr = new Intl.DateTimeFormat("tr-TR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    }).format(dateObj);
                    const timeStr = new Intl.DateTimeFormat("tr-TR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(dateObj);
                    
                    const isRevize = evt.action.startsWith("REVIZE: ");
                    let mainAction = evt.action.replace("Durum güncellendi: ", "Durum: ");
                    let changes: string[] = Array.isArray(evt.notes) ? evt.notes : [];
                    let lostReason: string | null = null;

                    const structuredHeader: { label: string; old: string; new: string }[] =
                      Array.isArray(evt.changes) ? evt.changes : [];
                    const structuredItems: { description: string; field: string; old: string; new: string }[] =
                      Array.isArray(evt.itemChanges) ? evt.itemChanges : [];
                    const hasStructured = structuredHeader.length > 0 || structuredItems.length > 0;

                    if (isRevize) {
                      mainAction = "Revize Edildi";
                      const details = evt.action.substring(8);
                      if (!hasStructured && details && details !== "Düzenlendi" && details !== "Sipariş güncellendi") {
                        changes = details.split(", ");
                      }
                    } else if (mainAction.includes("Kaybedildi (Neden:")) {
                      const match = mainAction.match(/Kaybedildi \(Neden:\s*(.*?)\)/);
                      if (match) {
                        lostReason = match[1];
                        mainAction = "Durum: Kaybedildi";
                      }
                    }

                    const style = getEventStyle(mainAction);
                    const Icon = style.icon;

                    return (
                      <div key={idx} className="relative flex items-start group">
                        <div className={`absolute left-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white dark:border-neutral-900 ${style.bg} ${style.color} z-10 transition-transform group-hover:scale-110 duration-300`}>
                          <Icon className="h-3 w-3" />
                        </div>
                        
                        <div className="ml-9 w-full">
                          <div className={`rounded-xl border ${style.border} bg-white p-3 shadow-sm transition-all hover:shadow dark:bg-neutral-900/50`}>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 mb-2">
                              <div>
                                <h4 className={`text-[13px] font-bold ${style.color}`}>
                                  {mainAction}
                                </h4>
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3 mt-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {qualityNo && (
                                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/40 shadow-sm">
                                        <ShieldCheck className="h-3 w-3" />
                                        {qualityNo}
                                      </span>
                                    )}
                                    {deliveryNo && (
                                      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 border border-teal-200 dark:border-teal-800/40 shadow-sm">
                                        <Truck className="h-3 w-3" />
                                        {deliveryNo}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-neutral-400 mt-1">
                                  <User className="h-3 w-3" />
                                  <span className="font-medium text-slate-700 dark:text-neutral-300">{evt.userName}</span>
                                  <span className="text-[9px] opacity-75 bg-slate-100 dark:bg-neutral-800 px-1 py-0.5 rounded border border-slate-200 dark:border-neutral-700">
                                    {evt.userRole}
                                  </span>
                                </div>
                              </div>
                              <div className="shrink-0 mt-1 sm:mt-0">
                                <span className="inline-flex items-center justify-center rounded bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200 dark:bg-neutral-800/50 dark:text-neutral-400 dark:ring-neutral-700/50">
                                  {dateStr} <span className="mx-1 opacity-50">•</span> {timeStr}
                                </span>
                              </div>
                            </div>

                            {hasStructured && (
                              <div className="mt-2 rounded-lg bg-slate-50 p-2 text-left dark:bg-neutral-950/50 border border-slate-100 dark:border-neutral-800">
                                <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">Alan Bazlı Değişiklikler (eski → yeni)</p>
                                <ul className="space-y-1.5">
                                  {structuredHeader.map((c, i) => (
                                    <li key={`h-${i}`} className="flex items-center gap-1.5 text-[11px]">
                                      <div className="h-1 w-1 rounded-full bg-amber-400 shrink-0" />
                                      <span className="font-semibold text-slate-500 dark:text-neutral-400">{c.label}:</span>
                                      <span className="font-medium line-through decoration-slate-300 text-slate-500 dark:decoration-neutral-600 dark:text-neutral-500">{c.old}</span>
                                      <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                                      <span className="font-semibold text-slate-700 dark:text-neutral-200">{c.new}</span>
                                    </li>
                                  ))}
                                  {structuredItems.map((c, i) => (
                                    <li key={`i-${i}`} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                      <div className="h-1 w-1 rounded-full bg-sky-400 shrink-0" />
                                      <span className="max-w-[180px] truncate font-semibold text-slate-600 dark:text-neutral-300" title={c.description}>{c.description}</span>
                                      <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-bold uppercase text-slate-500 dark:bg-neutral-800 dark:text-neutral-400">{c.field}</span>
                                      <span className="font-medium line-through decoration-slate-300 text-slate-500 dark:decoration-neutral-600 dark:text-neutral-500">{c.old}</span>
                                      <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                                      <span className="font-semibold text-slate-700 dark:text-neutral-200">{c.new}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {changes.length > 0 && (
                              <div className="mt-2 rounded-lg bg-slate-50 p-2 text-left dark:bg-neutral-950/50 border border-slate-100 dark:border-neutral-800">
                                <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">Detaylar / Değişiklikler</p>
                                <ul className="space-y-1.5">
                                  {changes.map((c, i) => {
                                    const parts = c.split(" -> ");
                                    if (parts.length === 2) {
                                      return (
                                        <li key={i} className="flex items-center gap-1.5 text-[11px]">
                                          <div className="h-1 w-1 rounded-full bg-amber-400 shrink-0" />
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-medium line-through decoration-slate-300 text-slate-500 dark:decoration-neutral-600 dark:text-neutral-500">{parts[0]}</span>
                                            <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                                            <span className="font-semibold text-slate-700 dark:text-neutral-200">{parts[1]}</span>
                                          </div>
                                        </li>
                                      );
                                    }
                                    return (
                                      <li key={i} className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-neutral-400">
                                        <div className="h-1 w-1 rounded-full bg-amber-400 shrink-0" />
                                        <span>{c}</span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}

                            {lostReason && (
                              <div className="mt-2 rounded-lg bg-rose-50/50 p-2 text-left dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30">
                                <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-rose-400/80">Kayıp Nedeni Detayı</p>
                                <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">{lostReason}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  
                  {loading && (
                    <p className="relative z-10 py-12 text-center text-sm font-medium text-slate-500 dark:text-neutral-400">Yükleniyor…</p>
                  )}
                  {!loading && loadError && (
                    <p className="relative z-10 py-12 text-center text-sm font-medium text-rose-600 dark:text-rose-400">Geçmiş yüklenemedi. Pencereyi kapatıp yeniden açın.</p>
                  )}
                  {!loading && !loadError && sortedHistory.length === 0 && (
                    <div className="py-12 text-center relative z-10">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-neutral-800 dark:text-neutral-500">
                        <History className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-medium text-slate-500 dark:text-neutral-400">Henüz geçmiş kaydı bulunmuyor.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
