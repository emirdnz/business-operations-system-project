"use client";

import MoneyInput from "@/components/MoneyInput";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calendar, CreditCard, Receipt, Clock, AlertTriangle } from "lucide-react";
import { useModalState } from "@/hooks/useModalState";
import Modal from "@/components/Modal";
import { addLeave, addAdvance, addOvertime, addSalary, getPayrollContext, type PayrollContext } from "./actions";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD } from "@/lib/ui-classes";

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const tl = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
const gun = (iso: string) => new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
function bugun(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const donemAdi = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  return `${AYLAR[m - 1] ?? ""} ${y}`;
};

function usePayrollContext(employeeId: string, period: string) {
  const [ctx, setCtx] = useState<PayrollContext | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setCtx(null);
    setLoading(true);
    getPayrollContext(employeeId, period)
      .then((r) => {
        if (!cancelled) setCtx(r);
      })
      .catch(() => {
        if (!cancelled) setCtx(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId, period]);
  return { ctx, loading };
}

const panelCls = "erp-inset rounded-lg p-3 text-xs";
const mutedCls = "text-slate-500 dark:text-[var(--color-text-muted)]";

function SalaryFields({ employeeId }: { employeeId: string }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const period = `${year}-${String(month).padStart(2, "0")}`;
  const { ctx, loading } = usePayrollContext(employeeId, period);
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  const [gross, setGross] = useState(0);

  const advances = ctx?.advances ?? [];
  const selected = advances.filter((a) => !unchecked.has(a.id));
  const deduction = selected.reduce((s, a) => s + a.amount, 0);
  const payable = gross - deduction;
  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() - 2 + i);

  function toggle(id: string) {
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      <input type="hidden" name="period" value={period} />
      <input type="hidden" name="advanceIds" value={selected.map((a) => a.id).join(",")} />

      <div className="grid grid-cols-2 gap-3">
        <label className="erp-form-label">
          Ay
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={ERP_FIELD}>
            {AYLAR.map((a, i) => (
              <option key={a} value={i + 1}>{a}</option>
            ))}
          </select>
        </label>
        <label className="erp-form-label">
          Yıl
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={ERP_FIELD}>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </label>
      </div>

      {ctx?.existingSalary && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {donemAdi(period)} maaşı zaten kayıtlı ({tl(ctx.existingSalary.amount)}, {gun(ctx.existingSalary.createdAt)}). Aynı döneme ikinci kayıt girilemez.
        </p>
      )}

      <label className="erp-form-label">
        Aylık maaş (TL)
        <MoneyInput name="amount" required className={ERP_FIELD} onValueChange={setGross} />
      </label>

      <div className={panelCls}>
        <p className="mb-2 font-semibold text-slate-700 dark:text-[var(--color-text)]">
          {donemAdi(period)} avansları <span className={`font-normal ${mutedCls}`}>— işaretliler maaştan düşülür</span>
        </p>
        {loading ? (
          <p className={mutedCls}>Yükleniyor…</p>
        ) : advances.length === 0 ? (
          <p className={mutedCls}>Bu ay avans verilmemiş.</p>
        ) : (
          <ul className="space-y-1.5">
            {advances.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!unchecked.has(a.id)}
                    onChange={() => toggle(a.id)}
                    className="h-3.5 w-3.5 accent-sky-600"
                  />
                  <span className="tabular-nums">{gun(a.date)}</span>
                  <span className={`min-w-0 flex-1 truncate ${mutedCls}`}>{a.reason || "Avans"}</span>
                  <span className="font-semibold tabular-nums">{tl(a.amount)}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {ctx && ctx.overtimeHours > 0 && (
          <p className={`mt-2 ${mutedCls}`}>
            Bu ay puantaj: {ctx.regularHours.toLocaleString("tr-TR")} saat normal · {ctx.overtimeHours.toLocaleString("tr-TR")} saat fazla mesai
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className={panelCls}>
          <p className={mutedCls}>Maaş</p>
          <p className="font-semibold tabular-nums">{tl(gross)}</p>
        </div>
        <div className={panelCls}>
          <p className={mutedCls}>Düşülen avans</p>
          <p className="font-semibold tabular-nums">{deduction > 0 ? `− ${tl(deduction)}` : tl(0)}</p>
        </div>
        <div className={panelCls}>
          <p className={mutedCls}>Ödenecek</p>
          <p className={`font-bold tabular-nums ${payable < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>{tl(payable)}</p>
        </div>
      </div>
    </>
  );
}

function AdvanceFields({ employeeId }: { employeeId: string }) {
  const [date, setDate] = useState(bugun);
  const period = /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : bugun().slice(0, 7);
  const { ctx, loading } = usePayrollContext(employeeId, period);
  const advances = ctx?.advances ?? [];
  const total = advances.reduce((s, a) => s + a.amount, 0);

  return (
    <>
      <label className="erp-form-label">
        Tarih
        <input name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={ERP_FIELD} />
      </label>
      <label className="erp-form-label">
        Tutar (TL)
        <MoneyInput name="amount" required className={ERP_FIELD} />
      </label>
      <label className="erp-form-label">
        Açıklama
        <input name="reason" type="text" placeholder="Örn. bayram avansı" className={ERP_FIELD} />
      </label>

      <div className={panelCls}>
        <p className="mb-1.5 font-semibold text-slate-700 dark:text-[var(--color-text)]">
          {donemAdi(period)} dönemi <span className={`font-normal ${mutedCls}`}>— bu avans o ayın maaşından düşülür</span>
        </p>
        {loading ? (
          <p className={mutedCls}>Yükleniyor…</p>
        ) : advances.length === 0 ? (
          <p className={mutedCls}>Bu ay daha önce avans verilmemiş.</p>
        ) : (
          <p className={mutedCls}>
            Bu ay verilen: {advances.length} avans · toplam <span className="font-semibold text-slate-700 dark:text-[var(--color-text)]">{tl(total)}</span>
          </p>
        )}
        {ctx?.existingSalary && (
          <p className="mt-1.5 flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {donemAdi(period)} maaşı zaten kaydedildi — bu tarihle girilen avans o maaştan düşülemez. Sonraki ayın maaşından
            düşülmesi için avansı sonraki ayın tarihiyle girin.
          </p>
        )}
      </div>
    </>
  );
}

type ModalKind = "leave" | "advance" | "overtime" | "salary";

const ACTIONS: { id: ModalKind; label: string; icon: typeof Calendar }[] = [
  { id: "leave", label: "İzin", icon: Calendar },
  { id: "advance", label: "Avans", icon: Receipt },
  { id: "overtime", label: "Mesai", icon: Clock },
  { id: "salary", label: "Maaş", icon: CreditCard },
];

const TITLES: Record<ModalKind, string> = {
  leave: "İzin ekle",
  advance: "Avans ekle",
  overtime: "Puantaj / mesai ekle",
  salary: "Maaş kaydı ekle",
};

export default function HRActions({ employeeId, only }: { employeeId: string; only?: ModalKind[] }) {
  const router = useRouter();
  const { openModal, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [kind, setKind] = useState<ModalKind>("leave");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open(k: ModalKind) {
    setKind(k);
    setError(null);
    openModal();
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("employeeId", employeeId);
    startTransition(async () => {
      const run =
        kind === "leave"
          ? addLeave
          : kind === "advance"
            ? addAdvance
            : kind === "overtime"
              ? addOvertime
              : addSalary;
      const res = await run(formData);
      if (res?.ok) {
        closeAfterSave();
        router.refresh();
      } else {
        setError(res && "error" in res ? res.error : "Kayıt başarısız.");
      }
    });
  }

  return (
    <>
      <div className="flex flex-wrap justify-end gap-1.5">
        {ACTIONS.filter((a) => !only || only.includes(a.id)).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => open(id)}
            className={`${ERP_BTN_SECONDARY} inline-flex items-center gap-1 px-2.5 py-1.5 text-xs`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label} ekle
          </button>
        ))}
      </div>

      <Modal {...modalProps} title={TITLES[kind]}>
        <form action={handleSubmit} className="grid gap-3" {...formProps}>
          {kind === "leave" && (
            <>
              <label className="erp-form-label">
                Başlangıç
                <input name="startDate" type="date" required className={ERP_FIELD} />
              </label>
              <label className="erp-form-label">
                Bitiş
                <input name="endDate" type="date" required className={ERP_FIELD} />
              </label>
              <label className="erp-form-label">
                Neden
                <input name="reason" type="text" placeholder="Yıllık izin…" className={ERP_FIELD} />
              </label>
            </>
          )}
          {kind === "advance" && <AdvanceFields employeeId={employeeId} />}
          {kind === "overtime" && (
            <>
              <label className="erp-form-label">
                Tarih
                <input name="date" type="date" required className={ERP_FIELD} />
              </label>
              <label className="erp-form-label">
                Normal saat
                <input name="regularHours" type="number" step="0.5" defaultValue="8" required className={ERP_FIELD} />
              </label>
              <label className="erp-form-label">
                Fazla mesai
                <input name="hours" type="number" step="0.5" defaultValue="0" required className={ERP_FIELD} />
              </label>
              <label className="erp-form-label">
                Açıklama
                <input name="reason" type="text" className={ERP_FIELD} />
              </label>
            </>
          )}
          {kind === "salary" && <SalaryFields employeeId={employeeId} />}

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => void requestClose()} className={ERP_BTN_SECONDARY}>
              Vazgeç
            </button>
            <button type="submit" disabled={pending} className={`${ERP_BTN_PRIMARY} disabled:opacity-50`}>
              {pending ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
