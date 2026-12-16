import Link from "next/link";
import { FileText } from "lucide-react";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

export default function BillingQueueWidget({
  items,
}: {
  items: {
    id: string;
    deliveryNo: string;
    customerName: string;
    orderNo: string;
    deliveredAt: Date;
    href: string;
  }[];
}) {
  return (
    <div className="erp-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[var(--color-panel-border)]">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/40">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-[var(--color-heading)]">Faturalanacak İrsaliyeler</h3>
            <p className="text-xs text-slate-500">{items.length} bekleyen irsaliye</p>
          </div>
        </div>
        <Link href="/modul/fatura" className="text-xs font-semibold text-sky-600 hover:underline">
          Faturala →
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">Faturalanmayı bekleyen irsaliye yok.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-white/10">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-slate-50 dark:hover:bg-zinc-900/50"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-zinc-200">{item.deliveryNo}</p>
                  <p className="truncate text-xs text-slate-500">
                    {item.customerName} · {item.orderNo}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{fmtDate(item.deliveredAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
