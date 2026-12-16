import React from 'react';
import { prisma } from '@/lib/prisma';
import { demoFilter, sharedScope } from '@/lib/demo-scope';
import { FileText, Users, BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { moneyNum } from '@/lib/money';

function fmtReminder(d: Date) {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' }).format(d);
}

function formatTRY(num: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(num);
}

export default async function DashboardSatis({ session }: { session: any }) {
  const scope = demoFilter(session);
  const shared = sharedScope(session);

  const openQuoteStatuses = ["TASLAK", "GONDERILDI", "REVIZE"] as const;
  const openQuotesCount = await prisma.quote.count({
    where: { ...shared, status: { in: [...openQuoteStatuses] } },
  });

  const now = new Date();
  const horizon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const upcomingCrm = await prisma.customerActivity.findMany({
    where: {
      reminderDate: { gte: now, lte: horizon },
      customer: { isDemo: scope.isDemo },
    },
    orderBy: { reminderDate: 'asc' },
    take: 6,
    include: { customer: { select: { id: true, companyName: true } } },
  });

  const openQuotes = await prisma.quote.findMany({
    where: { ...shared, status: { in: [...openQuoteStatuses] } },
  });
  const pipelineValue = openQuotes.reduce((acc, q) => acc + moneyNum(q.totalAmount), 0);

  return (
    <div className="space-y-6 mt-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Açık Teklifler</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{openQuotesCount}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Yaklaşan CRM Etkinlikleri</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{upcomingCrm.length}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <BarChart3 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Pipeline Değeri</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{formatTRY(pipelineValue)}</p>
            </div>
          </div>
        </div>
      </div>
      
      {upcomingCrm.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">
            Yaklaşan CRM Etkinlikleri
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingCrm.map((a) => (
              <Link
                key={a.id}
                href={`/modul/crm/${a.customerId}`}
                className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 transition hover:border-amber-300 dark:border-white/[0.08] dark:bg-zinc-950"
              >
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{fmtReminder(a.reminderDate!)}</p>
                <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-zinc-100">{a.title}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">{a.customer?.companyName}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
