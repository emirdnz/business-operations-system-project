import React from 'react';
import { prisma } from '@/lib/prisma';
import { sharedScope } from '@/lib/demo-scope';
import Link from 'next/link';
import { ClipboardList } from 'lucide-react';

export default async function DashboardOperator({ session }: { session: any }) {
  const shared = sharedScope(session);
  const activeWorkOrders = await prisma.workOrder.findMany({
    where: { ...shared, status: 'URETIMDE' },
    include: { order: { include: { customer: true } } },
    take: 10
  });

  return (
    <div className="mt-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950 max-w-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
            <ClipboardList className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">Atanan İş Emirleri</h2>
        </div>
        
        {activeWorkOrders.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-zinc-400">Aktif iş emri bulunmuyor.</p>
        ) : (
          <ul className="space-y-3">
            {activeWorkOrders.map(wo => (
              <li key={wo.id} className="border-b border-slate-100 dark:border-white/5 pb-3 last:border-0">
                <Link href={`/modul/is-emri/${wo.id}`} className="flex justify-between items-center group">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-zinc-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">{wo.workOrderNo}</p>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">{wo.order?.customer?.companyName || 'Bilinmiyor'}</p>
                  </div>
                  <span className="text-xs font-medium px-2.5 py-1 bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400 rounded-full">Devam Ediyor</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
