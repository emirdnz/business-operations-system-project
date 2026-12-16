import Link from "next/link";
import { Receipt, AlertCircle, ShoppingCart, CalendarClock } from "lucide-react";

function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export default function FinanceStripWidget({
  monthLabel,
  monthlyInvoices,
  totalReceivable,
  overdueAmount,
  upcomingIn,
  openOrders,
}: {
  monthLabel: string;
  monthlyInvoices: string;
  totalReceivable: number;
  overdueAmount: number;
  upcomingIn: number;
  openOrders: number;
}) {
  const cards = [
    {
      icon: Receipt,
      label: "Bu Ay Fatura",
      value: monthlyInvoices,
      sub: monthLabel,
      href: "/modul/fatura",
    },
    {
      icon: AlertCircle,
      label: "Açık Alacak",
      value: fmtTRY(totalReceivable),
      sub: "Fatura bazlı cari",
      href: "/modul/finans?tab=cari",
    },
    {
      icon: CalendarClock,
      label: "Kasaya Girecek",
      value: fmtTRY(upcomingIn),
      sub: overdueAmount > 0 ? `${fmtTRY(overdueAmount)} gecikmiş` : "Vade panosu",
      href: "/modul/finans?tab=vade",
    },
    {
      icon: ShoppingCart,
      label: "Açık Sipariş",
      value: String(openOrders),
      sub: "Üretim bandında",
      href: "/modul/siparis",
    },
  ];

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-zinc-200">Finans & operasyon özeti</h2>
        <span className="text-xs capitalize text-slate-400 dark:text-zinc-500">{monthLabel}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="erp-glass rounded-xl p-4 transition hover:shadow-sm dark:shadow-none"
            >
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-zinc-900 dark:text-zinc-400">
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100 md:text-xl">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-zinc-300">{card.label}</p>
              <p className="text-[10px] text-slate-400 dark:text-zinc-500">{card.sub}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
