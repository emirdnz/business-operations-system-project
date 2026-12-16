"use client";

import { CalendarDays } from "lucide-react";
import { paymentTermCalloutBody, type PaymentTermParty } from "@/lib/payment-term";

type Props = {
  party: PaymentTermParty;
  dayOfMonth?: number | null;
  className?: string;
};

export default function PaymentTermCallout({ party, dayOfMonth, className = "" }: Props) {
  const { title, beforeDay, day, afterDay } = paymentTermCalloutBody(party, dayOfMonth);

  return (
    <div
      role="note"
      className={`erp-callout-info sm:col-span-2 ${className}`.trim()}
    >
      <div className="erp-callout-info-icon" aria-hidden>
        <CalendarDays className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="erp-callout-info-title">{title}</p>
        <p className="erp-callout-info-body">
          {beforeDay}
          {day != null ? (
            <strong className="font-semibold text-sky-800 dark:text-sky-200">{day}. günü</strong>
          ) : (
            <span className="font-medium text-slate-500 dark:text-slate-400">[gün giriniz]</span>
          )}
          {afterDay}
        </p>
      </div>
    </div>
  );
}
