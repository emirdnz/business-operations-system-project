import React from 'react';
import { demoFilter, sharedScope, financialScopeWhere } from '@/lib/demo-scope';
import { getDashboardKpis } from '@/lib/dashboard-stats';
import DashboardInteractiveCards from '@/components/DashboardInteractiveCards';
import DashboardRevenueChart from '@/components/charts/DashboardRevenueChart';

export default async function DashboardAdmin({ session }: { session: any }) {
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const finWhere = financialScopeWhere(session);
  const { monthLabel, cards, chartData } = await getDashboardKpis(scope, shared, finWhere);

  return (
    <>
      <p className="mb-4 text-xs text-slate-500 dark:text-[var(--color-text-muted)]">{monthLabel}</p>
      <DashboardInteractiveCards cards={cards} />
      <DashboardRevenueChart data={chartData} />
    </>
  );
}
