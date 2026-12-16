"use client";

import { useModalState } from "@/hooks/useModalState";
import { History, Recycle } from "lucide-react";
import Modal from "@/components/Modal";
import { Badge } from "@/components/Badge";
import { movementType } from "@/lib/constants";
import { moneyNum } from "@/lib/money";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}
function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export function MovementsModal({ movements }: { movements: any[] }) {
  const { open, openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();

  return (
    <>
      <button onClick={openModal} className="erp-btn-secondary gap-2 px-4 py-2 text-sm font-medium">
        <History className="h-4 w-4 text-sky-500" />
        Stok Hareketlerini Gör
      </button>

      <Modal {...modalProps} title="Son Stok Hareketleri">
        <div className="overflow-x-auto erp-card rounded-2xl">
          <table className="erp-data-table w-full min-w-[500px] border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.03] dark:text-zinc-100/40">
              <tr>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Tarih</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Malzeme</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Tip</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Miktar</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((mv) => {
                const t = movementType(mv.type);
                return (
                  <tr key={mv.id} className="align-middle transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle text-slate-500 dark:text-zinc-400 dark:border-white/[0.06]">{fmtDate(mv.date)}</td>
                    <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle font-medium text-slate-700 dark:text-zinc-200 dark:border-white/[0.06] truncate max-w-[200px]">{mv.material.name}</td>
                    <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle dark:border-white/[0.06]"><Badge className={t.badge}>{t.label}</Badge></td>
                    <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle font-medium text-slate-700 dark:text-zinc-200 dark:border-white/[0.06]">{fmtNum(mv.quantity)} {mv.unit}</td>
                  </tr>
                );
              })}
              {movements.length === 0 && (
                <tr><td colSpan={4} className="border-b border-slate-100 px-5 py-10 text-center text-slate-400 dark:text-zinc-500 dark:border-white/[0.06]">Hareket yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Modal>
    </>
  );
}

export function ScrapsModal({ scraps }: { scraps: any[] }) {
  const { openModal, modalProps } = useModalState();
  const scrapTotal = scraps.reduce((s, x) => s + moneyNum(x.totalAmount), 0);

  return (
    <>
      <button onClick={openModal} className="erp-btn-secondary gap-2 px-4 py-2 text-sm font-medium">
        <Recycle className="h-4 w-4 text-amber-500" />
        Talaş & Hurda Listesi
      </button>

      <Modal {...modalProps} title="Talaş & Hurda Gelirleri">
        <div className="mb-4 flex justify-between items-center bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/30 p-4 rounded-xl">
          <div className="text-amber-800 dark:text-amber-400 font-medium">Toplam Talaş Geliri</div>
          <div className="text-xl font-bold text-amber-700 dark:text-amber-500">{fmtTRY(scrapTotal)}</div>
        </div>
        <div className="overflow-x-auto erp-card rounded-2xl">
          <table className="erp-data-table w-full min-w-[500px] border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.03] dark:text-zinc-100/40">
              <tr>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Tarih</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Ağırlık</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Tutar</th>
                <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-white/[0.08]">Kayıt</th>
              </tr>
            </thead>
            <tbody>
              {scraps.map((s) => (
                <tr key={s.id} className="align-middle transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle text-slate-500 dark:text-zinc-400 dark:border-white/[0.06]">{fmtDate(s.date)}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle font-medium text-slate-700 dark:text-zinc-200 dark:border-white/[0.06]">{fmtNum(s.weightKg)} kg</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle font-medium text-slate-800 dark:text-zinc-100 dark:border-white/[0.06]">{fmtTRY(moneyNum(s.totalAmount))}</td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 align-middle dark:border-white/[0.06]">
                    <Badge className={s.isOfficial ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-slate-100 text-slate-500 dark:bg-white/[0.05] dark:text-zinc-400"}>
                      {s.isOfficial ? "Resmi" : "Gayriresmi"}
                    </Badge>
                  </td>
                </tr>
              ))}
              {scraps.length === 0 && (
                <tr><td colSpan={4} className="border-b border-slate-100 px-5 py-10 text-center text-slate-400 dark:text-zinc-500 dark:border-white/[0.06]">Henüz kayıt yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Modal>
    </>
  );
}
