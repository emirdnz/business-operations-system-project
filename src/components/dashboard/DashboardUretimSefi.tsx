import { prisma } from '@/lib/prisma';
import { sharedScope } from '@/lib/demo-scope';
import { Wrench, Boxes, FileText, AlertTriangle } from 'lucide-react';
import { ACTIVE_WORKORDER_STATUSES } from '@/lib/machine-status';

export default async function DashboardUretimSefi({ session }: { session: any }) {
  const shared = sharedScope(session);
  
  const activeWorkOrders = await prisma.workOrder.count({
    where: { deletedAt: null, status: { in: [...ACTIVE_WORKORDER_STATUSES] }, order: shared },
  });
  const brokenMachines = await prisma.machine.count({ where: { ...shared, status: 'ARIZALI' } });
  
  const materials = await prisma.material.findMany({ where: { ...shared, deletedAt: null }, select: { criticalLevel: true, currentStock: true } });
  const criticalStock = materials.filter(m => m.criticalLevel > 0 && m.currentStock <= m.criticalLevel).length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Aktif İş Emirleri</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{activeWorkOrders}</p>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Arızalı Makineler</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{brokenMachines}</p>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
            <Boxes className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Kritik Stok</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{criticalStock}</p>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-zinc-950">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Fire Oranı</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">-%</p>
          </div>
        </div>
      </div>
    </div>
  );
}
