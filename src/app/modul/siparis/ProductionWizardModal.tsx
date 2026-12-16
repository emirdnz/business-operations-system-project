"use client";

import { Fragment, useState, useTransition, useEffect } from "react";
import { X, ArrowRight, ArrowLeft, CheckCircle, AlertTriangle, Factory, Cog, UserRound } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { getBomDetails, startProductionFlow } from "./actions";
import Link from "next/link";

type ItemRouting = {
  machineIds: string[];
  operatorIds: string[];
  startDate: string;
  endDate: string;
  notes: string;
  bomId?: string;
};

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const emptyRouting = (): ItemRouting => ({
  machineIds: [],
  operatorIds: [],
  startDate: localToday(),
  endDate: "",
  notes: "",
});

function ChipToggleGroup({
  options,
  value,
  onChange,
  empty,
  kind,
}: {
  options: { id: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  empty: string;
  kind: "machine" | "operator";
}) {
  if (options.length === 0) return <p className="text-[11px] text-slate-400">{empty}</p>;
  const Icon = kind === "machine" ? Cog : UserRound;
  const onCls =
    kind === "machine"
      ? "border-sky-500 bg-sky-500/10 text-sky-700 dark:border-sky-400/60 dark:bg-sky-400/10 dark:text-sky-300"
      : "border-violet-500 bg-violet-500/10 text-violet-700 dark:border-violet-400/60 dark:bg-violet-400/10 dark:text-violet-300";
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              const next = new Set(value);
              if (on) next.delete(o.id);
              else next.add(o.id);
              onChange(options.filter((x) => next.has(x.id)).map((x) => x.id));
            }}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
              on ? onCls : "border-[var(--color-panel-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            <Icon className="h-3 w-3 shrink-0 opacity-70" />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function AssignRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 border-t border-[var(--color-panel-border)] py-2.5 first:border-t-0 first:pt-0 sm:grid-cols-[140px_1fr] sm:items-start sm:gap-3">
      <span className="pt-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-zinc-400">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export default function ProductionWizardModal({
  orderId,
  orderNo,
  orderItems,
  onClose,
  boms,
  machines,
  employees
}: {
  orderId: string;
  orderNo: string;
  orderItems: any[];
  onClose: () => void;
  boms: { id: string; label: string; orderId?: string | null }[];
  machines: { id: string; label: string }[];
  employees: { id: string; label: string }[];
}) {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [pending, startTransition] = useTransition();

  const [bomIds, setBomIds] = useState<Record<string, string>>({});
  const [bomDetailsMap, setBomDetailsMap] = useState<Record<string, any>>({});
  const [loadingBom, setLoadingBom] = useState(false);

  const [itemRouting, setItemRouting] = useState<Record<string, ItemRouting>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [bulk, setBulk] = useState<{ machineIds: string[]; operatorIds: string[]; startDate: string; endDate: string }>({
    machineIds: [],
    operatorIds: [],
    startDate: "",
    endDate: "",
  });
  
  useEffect(() => {
    const orderBoms = boms.filter(b => b.orderId === orderId);
    const initialBomIds: Record<string, string> = {};
    const usedBomIds = new Set<string>();

    orderItems.forEach(item => {
      let matched = orderBoms.find(b => {
        if (usedBomIds.has(b.id)) return false;
        const labelLower = b.label.toLowerCase();
        const prodLower = item.productCode ? item.productCode.toLowerCase() : "";
        const descLower = item.description ? item.description.toLowerCase() : "";
        return (prodLower && (labelLower.includes(prodLower) || prodLower.includes(labelLower))) || 
               (descLower && (labelLower.includes(descLower) || descLower.includes(labelLower)));
      });
      
      if (!matched && orderItems.length === 1 && orderBoms.length === 1) {
        matched = orderBoms[0];
      }

      if (matched) {
        initialBomIds[item.id] = matched.id;
        usedBomIds.add(matched.id);
      }
    });
    setBomIds(initialBomIds);
  }, [orderItems, boms, orderId]);

  useEffect(() => {
    setItemRouting(prev => {
      const next = { ...prev };
      let changed = false;
      orderItems.forEach(item => {
        if (!next[item.id]) {
          next[item.id] = { ...emptyRouting(), bomId: bomIds[item.id] };
          changed = true;
        } else if (next[item.id].bomId !== bomIds[item.id]) {
          next[item.id].bomId = bomIds[item.id];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [orderItems, bomIds]);

  useEffect(() => {
    const fetchBoms = async () => {
      setLoadingBom(true);
      const cache: Record<string, any> = {};
      const newMap: Record<string, any> = {};
      for (const [itemId, bId] of Object.entries(bomIds)) {
        if (!bId) continue;
        if (!cache[bId]) {
          cache[bId] = await getBomDetails(bId);
        }
        newMap[itemId] = cache[bId];
      }
      setBomDetailsMap(newMap);
      setLoadingBom(false);
    };
    fetchBoms();
  }, [bomIds]);

  const canAdvance =
    step === 1
      ? Object.values(bomIds).filter(Boolean).length > 0
      : step === 2
        ? Object.values(itemRouting).some(
            (r) => r.machineIds.length > 0 && r.operatorIds.length > 0,
          )
        : true;

  function handleNext() {
    if (step === 1) {
      if (Object.values(bomIds).filter(Boolean).length === 0) {
        showToast("Lütfen bir reçete (BOM) seçin.", "error");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const hasAnyRouting = Object.values(itemRouting).some(
        r => r.machineIds.length > 0 && r.operatorIds.length > 0
      );
      if (!hasAnyRouting) {
        showToast("Lütfen en az bir kalem için makine ve operatör atayın.", "error");
        return;
      }
      setStep(3);
    }
  }

  function handleFinish() {
    startTransition(async () => {
      const res = await startProductionFlow(orderId, {
        itemRouting
      });
      if (res.ok) {
        showToast("Üretime Hazırlık tamamlandı, sipariş ÜRETİMDE durumuna geçti.", "success");
        onClose();
      } else {
        showToast(res.error || "Hata oluştu", "error");
      }
    });
  }

  const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-zinc-500 dark:border-white/[0.08] dark:bg-zinc-900/50 dark:text-zinc-200";

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm">
      <div className={`max-h-[90vh] w-full ${step === 2 ? "max-w-5xl" : "max-w-3xl"} overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)] flex flex-col`}>
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4 dark:border-white/[0.04] dark:bg-zinc-900/20">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400">
              <Factory className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800 dark:text-zinc-100">Üretime Hazırlık Sihirbazı</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{orderNo} nolu sipariş için planlama adımları</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-100 px-6 py-4 dark:border-white/[0.04]">
          <div className={`flex flex-1 items-center gap-2 ${step >= 1 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`}>
            <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step >= 1 ? 'bg-sky-100 dark:bg-sky-900/30' : 'bg-slate-100'}`}>1</div>
            <span className="text-sm font-medium">Malzeme Kontrolü</span>
          </div>
          <div className={`flex flex-1 items-center gap-2 ${step >= 2 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`}>
            <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step >= 2 ? 'bg-sky-100 dark:bg-sky-900/30' : 'bg-slate-100'}`}>2</div>
            <span className="text-sm font-medium">İş Emri & Rota</span>
          </div>
          <div className={`flex items-center gap-2 ${step >= 3 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`}>
            <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step >= 3 ? 'bg-sky-100 dark:bg-sky-900/30' : 'bg-slate-100'}`}>3</div>
            <span className="text-sm font-medium">Üretime Al</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Kullanılacak Reçete (BOM)
                </label>
                {(() => {
                  const orderBoms = boms.filter(b => b.orderId === orderId);

                  if (orderBoms.length === 0) {
                    return (
                      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-500/10">
                        <div className="flex gap-3">
                          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-500 shrink-0" />
                          <div>
                            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-400">Reçete Bulunamadı</h4>
                            <p className="mt-1 text-sm text-amber-700 dark:text-amber-500/80">
                              Bu sipariş numarasına ait hiçbir reçete bulunamadı. Lütfen ilgili sipariş için reçete oluşturun.
                            </p>
                            <Link href={`/modul/mrp-bom?orderId=${orderId}`} onClick={onClose} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300">
                              <ArrowRight className="h-4 w-4" />
                              Reçetelere Git
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const missingCount = orderItems.filter(item => !bomIds[item.id]).length;
                  
                  return (
                    <div className="rounded-xl border border-slate-200 overflow-hidden dark:border-white/[0.04]">
                      <div className="bg-slate-50 px-4 py-3 flex items-center justify-between dark:bg-zinc-900">
                        <span className="font-medium text-sm text-slate-700 dark:text-zinc-300">
                          Sipariş Kalemleri ({orderItems.length})
                        </span>
                        {missingCount > 0 && (
                          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 bg-amber-100 px-2 py-1 rounded dark:bg-amber-900/30 dark:text-amber-400">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {missingCount} Kalem Eksik
                          </span>
                        )}
                      </div>
                      <div className="max-h-[350px] overflow-y-auto">
                        <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
                          <thead className="bg-slate-50/90 text-xs text-slate-500 sticky top-0 backdrop-blur-md dark:bg-zinc-900/90 z-10 shadow-sm">
                            <tr>
                              <th className="whitespace-nowrap px-4 py-2.5 font-semibold">Kalem</th>
                              <th className="whitespace-nowrap px-4 py-2.5 font-semibold text-right w-24">Miktar</th>
                              <th className="whitespace-nowrap px-4 py-2.5 font-semibold w-[260px]">Reçete (BOM)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                            {orderItems.map(item => {
                              const isMissing = !bomIds[item.id];
                              return (
                                <tr key={item.id} className={`hover:bg-slate-50 dark:hover:bg-zinc-900/30 transition-colors ${isMissing ? "bg-amber-50/30 dark:bg-amber-900/10" : ""}`}>
                                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700 dark:text-zinc-300">
                                    <div className="flex flex-col">
                                      <span>{item.productCode || item.description || "İsimsiz"}</span>
                                      {item.productCode && item.description && (
                                        <span className="text-[10px] text-slate-400 font-normal">{item.description}</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-right text-slate-500 dark:text-zinc-400">
                                    {item.quantity}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3">
                                    <select 
                                      className={`w-full rounded-md border px-2 py-1.5 text-xs outline-none transition-colors dark:bg-zinc-900/50 ${
                                        isMissing 
                                          ? "border-amber-300 bg-amber-50 text-amber-800 focus:border-amber-500 dark:border-amber-700/50 dark:text-amber-300" 
                                          : "border-slate-200 bg-white text-slate-700 focus:border-zinc-500 dark:border-white/[0.08] dark:text-zinc-300"
                                      }`}
                                      value={bomIds[item.id] || ""}
                                      onChange={e => setBomIds(prev => ({ ...prev, [item.id]: e.target.value }))}
                                    >
                                      <option value="">— Reçete Seçiniz —</option>
                                      {orderBoms.map(b => (
                                        <option key={b.id} value={b.id}>{b.label}</option>
                                      ))}
                                    </select>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
</div>
                      </div>
                    </div>
                  );
                })()} 
              </div>

              {Object.keys(bomDetailsMap).length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-hidden dark:border-white/[0.04]">
                  <div className="bg-slate-50 px-4 py-3 font-medium text-sm text-slate-700 dark:bg-zinc-900 dark:text-zinc-300">
                    Genel Malzeme İhtiyaç Tablosu
                  </div>
                  <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
                    <thead className="bg-slate-50/50 text-xs text-slate-500 dark:bg-zinc-900/50">
                      <tr>
                        <th className="whitespace-nowrap px-4 py-2 font-medium">Malzeme</th>
                        <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Gereken Toplam</th>
                        <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Stokta</th>
                        <th className="whitespace-nowrap px-4 py-2 text-right font-medium">Durum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                      {(() => {
                         const agg: Record<string, any> = {};
                         orderItems.forEach(item => {
                           const bDetails = bomDetailsMap[item.id];
                           if (!bDetails) return;
                           bDetails.components.forEach((c: any) => {
                             let req = c.quantityPer * (item.quantity / bDetails.outputQty);
                             let stock = Math.max(0, c.currentStock);
                             let displayUnit = c.unit;

                             if (c.unit === "metre") {
                               req = req / 3;
                               stock = stock / 3;
                               displayUnit = "boy (3m)";
                             } else if (c.unit === "adet" || c.unit === "Adet") {
                               displayUnit = "boy (3m)";
                             }

                             if (!agg[c.materialName]) {
                               agg[c.materialName] = { materialName: c.materialName, unit: displayUnit, required: 0, currentStock: stock };
                             }
                             agg[c.materialName].required += req;
                           });
                         });
                         const aggs = Object.values(agg).map((a: any) => ({
                           ...a,
                           required: Math.ceil(a.required * 10) / 10,
                           shortfall: Math.max(0, Math.ceil((a.required - a.currentStock) * 10) / 10)
                         }));
                         
                         return aggs.map((c: any, i: number) => (
                          <tr key={i}>
                            <td className="whitespace-nowrap px-4 py-3 font-medium dark:text-zinc-300">{c.materialName}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right dark:text-zinc-400">{c.required} {c.unit}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right dark:text-zinc-400">{c.currentStock} {c.unit}</td>
                            <td className={`px-4 py-3 text-right font-semibold ${c.shortfall > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                              {c.shortfall > 0 ? `${c.shortfall} ${c.unit} EKSİK` : "Yeterli"}
                            </td>
                          </tr>
                         ));
                      })()}
                    </tbody>
                  </table>
</div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (() => {
            const allIds = orderItems.map((i) => i.id);
            const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
            const assignedCount = orderItems.filter((i) => {
              const r = itemRouting[i.id];
              return r && r.machineIds.length > 0 && r.operatorIds.length > 0;
            }).length;
            const namesOf = (list: { id: string; label: string }[], ids: string[]) =>
              ids.map((id) => list.find((x) => x.id === id)?.label ?? "?").join(", ");
            const bulkEmpty =
              bulk.machineIds.length === 0 && bulk.operatorIds.length === 0 && !bulk.startDate && !bulk.endDate;
            const apply = (ids: string[]) => {
              if (ids.length === 0) {
                showToast("Önce tablodan kalem seçin.", "error");
                return;
              }
              if (bulkEmpty) {
                showToast("Uygulanacak makine, operatör ya da tarih seçin.", "error");
                return;
              }
              setItemRouting((prev) => {
                const next = { ...prev };
                ids.forEach((id) => {
                  const r = next[id] ?? emptyRouting();
                  next[id] = {
                    ...r,
                    ...(bulk.machineIds.length ? { machineIds: bulk.machineIds } : {}),
                    ...(bulk.operatorIds.length ? { operatorIds: bulk.operatorIds } : {}),
                    ...(bulk.startDate ? { startDate: bulk.startDate } : {}),
                    ...(bulk.endDate ? { endDate: bulk.endDate } : {}),
                  };
                });
                return next;
              });
              showToast(`${ids.length} kaleme uygulandı.`, "success");
            };
            const toggleRow = (id: string) =>
              setSelected((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              });
            const dateCls =
              "w-full rounded-md border border-[var(--color-panel-border)] bg-[var(--color-input)] px-2 py-1 text-[11px] text-[var(--color-text)] outline-none focus:border-sky-400";
            const labelCls = "mb-1 block text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-zinc-400";

            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-1">
                  <div className="h-4 w-1 rounded-full bg-sky-500"></div>
                  <h3 className="text-[11px] font-bold tracking-widest text-slate-500 dark:text-zinc-400 uppercase">Kalem Bazlı Üretim Rotası</h3>
                  <span
                    className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      assignedCount === orderItems.length
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300"
                    }`}
                  >
                    {assignedCount} / {orderItems.length} kalem atandı
                  </span>
                </div>

                <div className="erp-inset space-y-2.5 rounded-xl p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">Toplu atama</p>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {selected.size > 0 ? `${selected.size} kalem seçili` : "Tablodan kalem seçin ya da tümüne uygulayın"}
                    </span>
                  </div>
                  <div>
                    <AssignRow label="Makine / İstasyon">
                      <ChipToggleGroup
                        kind="machine"
                        options={machines}
                        value={bulk.machineIds}
                        onChange={(v) => setBulk((b) => ({ ...b, machineIds: v }))}
                        empty="Makine kartı yok."
                      />
                    </AssignRow>
                    <AssignRow label="Operatör / Personel">
                      <ChipToggleGroup
                        kind="operator"
                        options={employees}
                        value={bulk.operatorIds}
                        onChange={(v) => setBulk((b) => ({ ...b, operatorIds: v }))}
                        empty="Personel yok."
                      />
                    </AssignRow>
                  </div>
                  <div className="flex flex-wrap items-end gap-2 border-t border-[var(--color-panel-border)] pt-2.5">
                    <label className="w-36">
                      <span className={labelCls}>Başlangıç</span>
                      <input type="date" value={bulk.startDate} onChange={(e) => setBulk((b) => ({ ...b, startDate: e.target.value }))} className={dateCls} />
                    </label>
                    <label className="w-36">
                      <span className={labelCls}>Bitiş</span>
                      <input type="date" value={bulk.endDate} onChange={(e) => setBulk((b) => ({ ...b, endDate: e.target.value }))} className={dateCls} />
                    </label>
                    <div className="ml-auto flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => apply([...selected])}
                        disabled={selected.size === 0 || bulkEmpty}
                        className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-40"
                      >
                        Seçili kalemlere uygula
                      </button>
                      <button
                        type="button"
                        onClick={() => apply(allIds)}
                        disabled={bulkEmpty}
                        className="rounded-lg border border-[var(--color-panel-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] transition hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-white/5"
                      >
                        Tümüne uygula
                      </button>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-[var(--color-panel-border)]">
                  <table className="w-full table-fixed text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:bg-white/[0.03] dark:text-zinc-400">
                      <tr>
                        <th className="w-9 px-2 py-2">
                          <input
                            type="checkbox"
                            aria-label="Tüm kalemleri seç"
                            checked={allSelected}
                            onChange={() => setSelected(allSelected ? new Set() : new Set(allIds))}
                            className="h-3.5 w-3.5 accent-sky-600"
                          />
                        </th>
                        <th className="w-8 px-1 py-2">#</th>
                        <th className="px-2 py-2">Kalem</th>
                        <th className="w-16 px-2 py-2 text-right">Adet</th>
                        <th className="w-[22%] px-2 py-2">Makine</th>
                        <th className="w-[18%] px-2 py-2">Operatör</th>
                        <th className="w-24 px-2 py-2">Başlangıç</th>
                        <th className="w-20 px-2 py-2 text-center">Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderItems.map((item, idx) => {
                        const routing = itemRouting[item.id] || emptyRouting();
                        const updateRouting = (key: keyof ItemRouting, value: any) => {
                          setItemRouting((prev) => ({
                            ...prev,
                            [item.id]: { ...(prev[item.id] ?? emptyRouting()), [key]: value },
                          }));
                        };
                        const isAssigned = routing.machineIds.length > 0 && routing.operatorIds.length > 0;
                        const isOpen = expanded === item.id;
                        const isSel = selected.has(item.id);
                        return (
                          <Fragment key={item.id}>
                            <tr
                              onClick={() => setExpanded(isOpen ? null : item.id)}
                              className={`cursor-pointer border-t border-[var(--color-panel-border)] transition ${
                                isSel ? "bg-sky-500/[0.06]" : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                              }`}
                            >
                              <td className="px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`${item.productCode || item.description} seç`}
                                  checked={isSel}
                                  onChange={() => toggleRow(item.id)}
                                  className="h-3.5 w-3.5 accent-sky-600"
                                />
                              </td>
                              <td className="px-1 py-1.5 tabular-nums text-slate-400">{idx + 1}</td>
                              <td className="truncate px-2 py-1.5" title={`${item.productCode ?? ""} ${item.description ?? ""}`}>
                                {item.productCode && <span className="font-mono font-semibold text-slate-700 dark:text-zinc-200">{item.productCode}</span>}
                                {item.productCode && item.description && <span className="mx-1 text-slate-400">·</span>}
                                <span className="text-slate-600 dark:text-zinc-300">{item.description}</span>
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums">{item.quantity}</td>
                              <td className="truncate px-2 py-1.5 text-sky-700 dark:text-sky-300" title={namesOf(machines, routing.machineIds)}>
                                {routing.machineIds.length ? (
                                  <>
                                    <Cog className="mr-1 inline h-3 w-3 align-[-2px] opacity-70" />
                                    {namesOf(machines, routing.machineIds)}
                                  </>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="truncate px-2 py-1.5 text-violet-700 dark:text-violet-300" title={namesOf(employees, routing.operatorIds)}>
                                {routing.operatorIds.length ? (
                                  <>
                                    <UserRound className="mr-1 inline h-3 w-3 align-[-2px] opacity-70" />
                                    {namesOf(employees, routing.operatorIds)}
                                  </>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-2 py-1.5 tabular-nums text-slate-600 dark:text-zinc-300">
                                {routing.startDate ? routing.startDate.split("-").reverse().join(".") : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-center">
                                {isAssigned ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                    <CheckCircle className="h-3 w-3" />
                                    Atandı
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/5 dark:text-zinc-400">Atanmadı</span>
                                )}
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="border-t border-[var(--color-panel-border)] bg-slate-50/60 dark:bg-white/[0.02]">
                                <td colSpan={8} className="px-4 py-3">
                                  <AssignRow label="Makine / İstasyon">
                                    <ChipToggleGroup kind="machine" options={machines} value={routing.machineIds} onChange={(v) => updateRouting("machineIds", v)} empty="Makine kartı yok." />
                                  </AssignRow>
                                  <AssignRow label="Operatör / Personel">
                                    <ChipToggleGroup kind="operator" options={employees} value={routing.operatorIds} onChange={(v) => updateRouting("operatorIds", v)} empty="Personel yok." />
                                  </AssignRow>
                                  <div className="grid gap-3 border-t border-[var(--color-panel-border)] pt-2.5 md:grid-cols-2">
                                    <div className="flex gap-2">
                                      <label className="flex-1">
                                        <span className={labelCls}>Başlangıç</span>
                                        <input type="date" value={routing.startDate} onChange={(e) => updateRouting("startDate", e.target.value)} className={dateCls} />
                                      </label>
                                      <label className="flex-1">
                                        <span className={labelCls}>Bitiş (isteğe bağlı)</span>
                                        <input type="date" value={routing.endDate} onChange={(e) => updateRouting("endDate", e.target.value)} className={dateCls} />
                                      </label>
                                    </div>
                                    <label>
                                      <span className={labelCls}>Not / Açıklama</span>
                                      <textarea
                                        rows={2}
                                        placeholder="Bu kalem için üretim notu..."
                                        value={routing.notes}
                                        onChange={(e) => updateRouting("notes", e.target.value)}
                                        className={`${dateCls} resize-none`}
                                      />
                                    </label>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {step === 3 && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                <CheckCircle className="h-10 w-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-zinc-100">Her Şey Hazır!</h3>
              <p className="text-slate-500 max-w-sm dark:text-zinc-400">
                Onayladığınızda sipariş <strong>ÜRETİMDE</strong> statüsüne geçer ve operatörlere görev bildirilir.
              </p>

              <div className="w-full max-w-lg space-y-2 pt-2 text-left">
                {orderItems.map((item) => {
                  const r = itemRouting[item.id];
                  if (!r) return null;
                  const bomLabel = boms.find((b) => b.id === bomIds[item.id])?.label;
                  const machineLabels = (r.machineIds ?? [])
                    .map((id) => machines.find((m) => m.id === id)?.label)
                    .filter(Boolean);
                  const operatorLabels = (r.operatorIds ?? [])
                    .map((id) => employees.find((e) => e.id === id)?.label)
                    .filter(Boolean);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.03]"
                    >
                      <p className="font-semibold text-slate-800 dark:text-zinc-100">
                        {item.description}
                        <span className="ml-1.5 font-normal text-slate-400">{item.quantity} adet</span>
                      </p>
                      <dl className="mt-1.5 space-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 font-medium">Reçete:</dt>
                          <dd className="truncate">{bomLabel ?? "—"}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 font-medium">Tezgah:</dt>
                          <dd className="truncate">{machineLabels.join(" → ") || "—"}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 font-medium">Operatör:</dt>
                          <dd className="truncate">{operatorLabels.join(", ") || "—"}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 font-medium">Başlangıç:</dt>
                          <dd>
                            {r.startDate || "—"}
                            {r.endDate ? ` → ${r.endDate}` : ""}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-6 py-4 dark:border-white/[0.04] dark:bg-zinc-900/20">
          {step > 1 ? (
            <button onClick={() => setStep(step - 1)} disabled={pending} className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-200 dark:text-zinc-300 dark:hover:bg-zinc-800">
              <ArrowLeft className="h-4 w-4" /> Geri
            </button>
          ) : <div></div>}

          {step < 3 ? (
            <button
              onClick={handleNext}
              disabled={loadingBom || !canAdvance}
              title={
                !canAdvance
                  ? step === 1
                    ? "Önce bir reçete (BOM) seçilmeli"
                    : "En az bir kalem için makine ve operatör atanmalı"
                  : undefined
              }
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              İleri <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button onClick={handleFinish} disabled={pending} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50">
              {pending ? "İşleniyor..." : "Üretime Al"} <CheckCircle className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
