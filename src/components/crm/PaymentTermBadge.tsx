import { CalendarDays, Clock3 } from "lucide-react";
import {
  formatPaymentTermActivityLabel,
  formatPaymentTermBadgeText,
  formatMonthWeekDayShort,
  type MonthWeekDay,
  type PaymentTermType,
} from "@/lib/payment-term";

type Props = {
  type?: PaymentTermType | string | null;
  days: number;
  dayOfMonth?: number | null;
  monthWeekDay?: MonthWeekDay | null;
};

const TEXT_CLS = "whitespace-nowrap";

export default function PaymentTermBadge({ type, days, dayOfMonth, monthWeekDay }: Props) {
  const isMonthEnd = type === "AY_SONU" || type === "AY_HAFTA";
  const isCash = type === "PESIN";
  const Icon = isMonthEnd ? CalendarDays : Clock3;
  const hasDay =
    isMonthEnd &&
    dayOfMonth != null &&
    dayOfMonth >= 1 &&
    dayOfMonth <= 31;
  const fullLabel = formatPaymentTermActivityLabel(type, days, dayOfMonth, monthWeekDay);

  if (isCash) {
    return (
      <span title={fullLabel} className="erp-badge-payment-term erp-badge-payment-term--cash bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20">
        <Icon className="h-3 w-3 shrink-0 opacity-75" aria-hidden />
        <span className={TEXT_CLS}>Peşin Ödeme</span>
      </span>
    );
  }

  if (type === "AY_HAFTA") {
    return (
      <span title={fullLabel} className="erp-badge-payment-term erp-badge-payment-term--month-end">
        <Icon className="h-3 w-3 shrink-0 opacity-75" aria-hidden />
        <span className={TEXT_CLS}>{formatMonthWeekDayShort(monthWeekDay)}</span>
      </span>
    );
  }

  if (isMonthEnd) {
    return (
      <span title={fullLabel} className="erp-badge-payment-term erp-badge-payment-term--month-end">
        <Icon className="h-3 w-3 shrink-0 opacity-75" aria-hidden />
        <span className={TEXT_CLS}>
          Ay Sonu Anlaşması
          {hasDay && (
            <>
              {" · "}
              <strong className="font-semibold">{dayOfMonth}</strong>
            </>
          )}
        </span>
      </span>
    );
  }

  return (
    <span title={fullLabel} className="erp-badge-payment-term erp-badge-payment-term--days">
      <Icon className="h-3 w-3 shrink-0 opacity-75" aria-hidden />
      <span className={TEXT_CLS}>{formatPaymentTermBadgeText(type, days)}</span>
    </span>
  );
}
