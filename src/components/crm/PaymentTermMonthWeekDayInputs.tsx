"use client";

import { CalendarDays } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import {
  TERM_MONTH_OPTIONS,
  TERM_WEEK_OPTIONS,
  TERM_WEEKDAY_OPTIONS,
  computeDueDate,
  formatMonthWeekDayLong,
  isValidMonthWeekDay,
  type PaymentTermParty,
} from "@/lib/payment-term";

type Props = {
  register: UseFormRegister<any>;
  errors: FieldErrors;
  inputCls: string;
  errorCls: string;
  party: PaymentTermParty;
  months?: number | null;
  week?: number | null;
  weekday?: number | null;
};

const toNum = (v: unknown) => (v === "" || v == null ? undefined : Number(v));

const fmtDay = (d: Date) =>
  d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" });

export default function PaymentTermMonthWeekDayInputs({
  register,
  errors,
  inputCls,
  errorCls,
  party,
  months,
  week,
  weekday,
}: Props) {
  const select = (name: string, label: string, options: { value: number; label: string }[]) => {
    const err = errors[name];
    return (
      <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
        {label}
        <select
          {...register(name, { setValueAs: toNum })}
          className={`mt-1.5 ${inputCls} ${err ? "border-red-400 focus:border-red-500" : ""}`}
        >
          <option value="">Seçin</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {err && <p className={errorCls}>{String(err.message ?? "")}</p>}
      </label>
    );
  };

  const t = { months, week, weekday };
  const valid = isValidMonthWeekDay(t);
  const example = valid
    ? computeDueDate(new Date(), {
        paymentTermType: "AY_HAFTA",
        paymentTermDays: 0,
        paymentTermMonths: months,
        paymentTermWeek: week,
        paymentTermWeekday: weekday,
      })
    : null;

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {select("paymentTermMonths", "Kaç Ay Sonra", TERM_MONTH_OPTIONS)}
        {select("paymentTermWeek", "Hafta", TERM_WEEK_OPTIONS)}
        {select("paymentTermWeekday", "Gün", TERM_WEEKDAY_OPTIONS)}
      </div>
      <div role="note" className="erp-callout-info">
        <div className="erp-callout-info-icon" aria-hidden>
          <CalendarDays className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="erp-callout-info-title">{party === "customer" ? "Tahsilat Planı" : "Ödeme Planı"}</p>
          <p className="erp-callout-info-body">
            {valid ? (
              <>
                Bu cariye ait faturaların vadesi:{" "}
                <strong className="font-semibold text-sky-800 dark:text-sky-200">{formatMonthWeekDayLong(t)}</strong>.
                {example && <> Örnek: bugün kesilen fatura → {fmtDay(example)}.</>}
              </>
            ) : (
              <span className="font-medium text-slate-500 dark:text-slate-400">Ay, hafta ve günü seçin.</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
