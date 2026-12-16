import {
  AlertCircle,
  Receipt,
  ShoppingCart,
  Cog,
} from "lucide-react";
import { demoFilter, sharedScope, financialScopeWhere } from "@/lib/demo-scope";
import { getDashboardKpis } from "@/lib/dashboard-stats";
import type { SessionUser } from "@/lib/auth";

const STRIP_ICONS = [Receipt, AlertCircle, ShoppingCart, Cog] as const;
const STRIP_IDS = ["monthly_invoices", "overdue", "active_orders", "machine_status"] as const;

interface OverviewKpiStripProps {
  session: SessionUser;
}

export default async function OverviewKpiStrip({ session }: OverviewKpiStripProps) {
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const finWhere = financialScopeWhere(session);
  const { monthLabel, cards } = await getDashboardKpis(scope, shared, finWhere);

  const stripCards = STRIP_IDS.map((id) => cards.find((c) => c.id === id)).filter(Boolean);

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-zinc-200">Finans & operasyon özeti</h2>
        <span className="text-xs capitalize text-slate-400 dark:text-zinc-500">{monthLabel}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stripCards.map((card, i) => {
          if (!card) return null;
          const Icon = STRIP_ICONS[i] ?? Receipt;
          return (
            <div
              key={card.id}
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
            </div>
          );
        })}
      </div>
    </section>
  );
}
