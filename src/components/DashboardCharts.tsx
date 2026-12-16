"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface MonthlyFinanceData {
  name: string;
  gelir: number;
  gider: number;
}

export interface CapacityData {
  running: number;
  total: number;
}

interface Props {
  monthlyFinance: MonthlyFinanceData[];
  capacityData?: CapacityData;
}

export function DashboardCharts({ monthlyFinance, capacityData }: Props) {
  const pct = capacityData && capacityData.total > 0 
    ? Math.round((capacityData.running / capacityData.total) * 100) 
    : 0;

  const deg = (pct / 100) * 360;

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="erp-card rounded-2xl p-6">
        <h3 className="mb-6 font-semibold text-[var(--color-heading)]">Son 6 Aylık Finansal Trend (₺)</h3>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyFinance} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorGelir" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorGider" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 12, fill: '#64748b' }} 
                dx={-10}
                tickFormatter={(value) => new Intl.NumberFormat("tr-TR", { notation: "compact", compactDisplay: "short" }).format(value)}
              />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                itemStyle={{ fontSize: '13px', fontWeight: 500 }}
                labelStyle={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}
                formatter={(value: any) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(Number(value))}
              />
              <Area type="monotone" dataKey="gelir" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorGelir)" name="Gelir" />
              <Area type="monotone" dataKey="gider" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorGider)" name="Gider" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      
      <div className="erp-card rounded-2xl p-6">
        <h3 className="mb-6 font-semibold text-[var(--color-heading)]">Makine Kapasitesi</h3>
        <div className="flex h-72 flex-col items-center justify-center text-center text-slate-500">
          {!capacityData || capacityData.total === 0 ? (
            <p className="text-sm text-slate-400">Kapasite verisi bulunamadı.</p>
          ) : (
            <>
              <div className="relative flex h-48 w-48 items-center justify-center rounded-full border-[16px] border-emerald-500/20">
                <div 
                  className="absolute inset-0 m-[-16px] rounded-full border-[16px] border-emerald-500 border-l-transparent border-b-transparent mix-blend-multiply dark:mix-blend-screen" 
                  style={{ transform: `rotate(${deg - 45}deg)`, opacity: pct > 0 ? 1 : 0 }}
                ></div>
                <div className="flex flex-col items-center">
                  <span className="text-3xl font-bold text-slate-900 dark:text-[var(--color-heading)]">%{pct}</span>
                  <span className="text-xs uppercase tracking-widest text-slate-400">Dolu</span>
                </div>
              </div>
              <p className="mt-6 text-sm text-slate-400">
                Toplam {capacityData.total} makinenin {capacityData.running} tanesi aktif olarak çalışıyor.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
