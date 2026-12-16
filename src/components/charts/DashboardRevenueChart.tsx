"use client";

import { motion } from "framer-motion";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";
interface ChartDataPoint {
  name: string;
  revenue: number;
  orders: number;
}

interface DashboardRevenueChartProps {
  data: ChartDataPoint[];
}

const formatCurrency = (value: any) => {
  const val = Number(value);
  if (isNaN(val)) return value;
  if (val >= 1000000) return `₺${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `₺${(val / 1000).toFixed(0)}K`;
  return `₺${val}`;
};

const formatTooltip = (value: any, name: any) => {
  const val = Number(value);
  if (name === "revenue") return [new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(val), "Ciro"];
  if (name === "orders") return [val, "Sipariş Sayısı"];
  return [val, name];
};

export default function DashboardRevenueChart({ data }: DashboardRevenueChartProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.5 }}
      className="erp-glass rounded-2xl p-6 mb-10 w-full h-[400px]"
    >
      <div className="mb-6 flex flex-col gap-1">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Ciro Eğilimi (TRY)</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">Son 7 aylık TRY satış faturaları</p>
      </div>
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="name" 
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#64748b' }}
              dy={10}
            />
            <YAxis 
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#64748b' }}
              tickFormatter={formatCurrency}
              dx={-10}
            />
            <CartesianGrid vertical={false} stroke="#334155" strokeOpacity={0.15} />
            <Tooltip 
              formatter={formatTooltip}
              contentStyle={{ 
                backgroundColor: 'rgba(30, 41, 59, 0.8)', 
                borderRadius: '12px',
                border: '1px solid rgba(255,255,255,0.1)',
                backdropFilter: 'blur(8px)',
                color: '#f8fafc'
              }}
              itemStyle={{ color: '#f8fafc' }}
            />
            <Area 
              type="monotone" 
              dataKey="revenue" 
              stroke="#0ea5e9" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorRevenue)" 
              activeDot={{ r: 6, strokeWidth: 0, fill: '#0ea5e9' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}
