"use client";

import { useState, useEffect } from "react";
import { useModalState } from "@/hooks/useModalState";
import { History, Wrench, Clock, Banknote, Loader2 } from "lucide-react";
import Modal from "@/components/Modal";
import { Badge } from "@/components/Badge";
import { maintenanceType } from "@/lib/constants";
import { getMachineMaintenanceHistory } from "./actions";

function fmtDate(d: Date | string) {
  const dateObj = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(dateObj);
}
function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export default function MachineHistoryModal({
  machine,
}: {
  machine: { id: string; name: string };
}) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setLoading(true);
      getMachineMaintenanceHistory(machine.id)
        .then((res) => {
          setRecords(res);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [open, machine.id]);

  return (
    <>
      <button
        onClick={openModal}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10"
      >
        <History className="h-3.5 w-3.5 text-sky-500" />
        Geçmişi Gör
      </button>

      <Modal {...modalProps} title={`${machine.name} Bakım Geçmişi`}>
        <div className="max-h-[60vh] overflow-y-auto p-4">
          {loading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : (
            <div className="space-y-4">
              {records.map((r) => {
                const t = maintenanceType(r.type);
                return (
                  <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900/50">
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Wrench className="h-4 w-4 text-slate-400" />
                        <p className="text-sm font-semibold text-slate-800 dark:text-neutral-200">{fmtDate(r.date)}</p>
                      </div>
                      <Badge className={t.badge}>{t.label}</Badge>
                    </div>
                    {r.description && <p className="mt-2 text-sm text-slate-600 dark:text-neutral-400 leading-relaxed">{r.description}</p>}
                    
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-500 dark:text-neutral-400">
                      {r.downtimeHours > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-2 py-1 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400">
                          <Clock className="h-3.5 w-3.5" />{r.downtimeHours} sa duruş
                        </span>
                      )}
                      {Number(r.cost) > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                          <Banknote className="h-3.5 w-3.5" />{fmtTRY(Number(r.cost))}
                        </span>
                      )}
                      {r.technician && <span className="inline-flex items-center gap-1.5"><span className="text-[10px]">👷</span> {r.technician}</span>}
                    </div>
                    {r.partsReplaced && (
                      <div className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-slate-600 dark:bg-neutral-800 dark:text-neutral-400">
                        <span className="font-semibold">Değişen Parça:</span> {r.partsReplaced}
                      </div>
                    )}
                  </div>
                );
              })}
              {records.length === 0 && (
                <p className="text-center text-sm text-slate-400 py-8">
                  Bu makine için bakım kaydı bulunamadı.
                </p>
              )}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
