import React from 'react';
import { prisma } from '@/lib/prisma';
import { demoFilter, sharedScope } from '@/lib/demo-scope';
import { Boxes, Package, ShoppingCart } from 'lucide-react';

export default async function DashboardDepo({ session }: { session: any }) {
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  
  const materials = await prisma.material.findMany({ where: { ...shared, deletedAt: null }, select: { criticalLevel: true, currentStock: true } });
  const criticalStock = materials.filter(m => m.criticalLevel > 0 && m.currentStock <= m.criticalLevel).length;

  const pendingPurchases = await prisma.purchaseRequest.count({ where: { ...shared, status: 'BEKLIYOR' } });

  const lastMovements = await prisma.stockMovement.findMany({
    where: { isDemo: scope.isDemo },
    orderBy: { date: 'desc' },
    take: 5,
    include: { material: true }
  });

  return (
    <div className="space-y-6 mt-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-zinc-400">Bekleyen Satın Alma</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{pendingPurchases}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/[0.08] dark:bg-zinc-950 p-6">
        <h3 className="text-lg font-semibold mb-4 text-slate-800 dark:text-zinc-100">Son 5 Stok Hareketi</h3>
        <ul className="space-y-3">
          {lastMovements.map(m => (
            <li key={m.id} className="flex justify-between border-b border-slate-100 dark:border-white/5 pb-2">
              <span className="text-sm text-slate-700 dark:text-zinc-300">{m.material?.name || 'Bilinmiyor'} - {m.type}</span>
              <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{m.quantity}</span>
            </li>
          ))}
          {lastMovements.length === 0 && (
            <p className="text-sm text-slate-500">Kayıt bulunamadı.</p>
          )}
        </ul>
      </div>
    </div>
  );
}
