"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getNavHubsForRole, getDefaultHubPath, getHubModules } from "@/lib/navigation";
import { useMemo, useState } from "react";

interface OverviewQuickAccessProps {
  role: string;
}

const HUB_COLORS: Record<string, { gradient: string; ring: string; icon: string; badge: string }> = {
  satis:        { gradient: "from-sky-500 to-blue-600",    ring: "ring-sky-200 dark:ring-sky-500/30",    icon: "bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400",    badge: "bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300" },
  uretim:       { gradient: "from-violet-500 to-purple-600", ring: "ring-violet-200 dark:ring-violet-500/30", icon: "bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400", badge: "bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300" },
  "canli-izleme": { gradient: "from-emerald-500 to-teal-600",  ring: "ring-emerald-200 dark:ring-emerald-500/30",  icon: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",  badge: "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300" },
  lojistik:     { gradient: "from-orange-500 to-amber-600", ring: "ring-orange-200 dark:ring-orange-500/30", icon: "bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400", badge: "bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300" },
  stok:         { gradient: "from-cyan-500 to-sky-600",     ring: "ring-cyan-200 dark:ring-cyan-500/30",     icon: "bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",     badge: "bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300" },
  finans:       { gradient: "from-green-500 to-emerald-600", ring: "ring-green-200 dark:ring-green-500/30", icon: "bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400", badge: "bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-300" },
  varlik:       { gradient: "from-yellow-500 to-orange-500", ring: "ring-yellow-200 dark:ring-yellow-500/30", icon: "bg-yellow-50 dark:bg-yellow-500/10 text-yellow-600 dark:text-yellow-400", badge: "bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-300" },
  ik:           { gradient: "from-pink-500 to-rose-600",    ring: "ring-pink-200 dark:ring-pink-500/30",    icon: "bg-pink-50 dark:bg-pink-500/10 text-pink-600 dark:text-pink-400",    badge: "bg-pink-100 dark:bg-pink-500/20 text-pink-700 dark:text-pink-300" },
  raporlar:     { gradient: "from-indigo-500 to-blue-600",  ring: "ring-indigo-200 dark:ring-indigo-500/30",  icon: "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",  badge: "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300" },
  sistem:       { gradient: "from-slate-500 to-zinc-600",   ring: "ring-slate-200 dark:ring-slate-500/30",   icon: "bg-slate-50 dark:bg-slate-500/10 text-slate-600 dark:text-slate-400",   badge: "bg-slate-100 dark:bg-slate-500/20 text-slate-700 dark:text-slate-300" },
};

const DEFAULT_COLOR = { gradient: "from-slate-400 to-slate-600", ring: "ring-slate-200", icon: "bg-slate-100 text-slate-500", badge: "bg-slate-100 text-slate-600" };

export default function OverviewQuickAccess({ role }: OverviewQuickAccessProps) {
  const hubs = useMemo(() => getNavHubsForRole(role), [role]);
  const moduleCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const hub of hubs) {
      map.set(hub.id, getHubModules(hub.id, role).length);
    }
    return map;
  }, [hubs, role]);
  const [hovered, setHovered] = useState<string | null>(null);

  if (hubs.length === 0) return null;

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-800 dark:text-zinc-100 tracking-wide uppercase">Modüller</h2>
          <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">{hubs.length} ana modül grubu</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {hubs.map((hub) => {
          const Icon = hub.icon;
          const href = getDefaultHubPath(hub.id, role);
          const colors = HUB_COLORS[hub.id] ?? DEFAULT_COLOR;
          const isHovered = hovered === hub.id;
          const allowedCount = moduleCounts.get(hub.id) ?? 0;

          return (
            <Link
              key={hub.id}
              href={href}
              onMouseEnter={() => setHovered(hub.id)}
              onMouseLeave={() => setHovered(null)}
              className={`group relative flex flex-col gap-3 rounded-2xl border p-4 transition-all duration-200
                ${isHovered
                  ? `border-transparent shadow-sm dark:shadow-none ring-2 ${colors.ring} bg-white dark:bg-zinc-900`
                  : "border-slate-200/80 bg-white dark:border-white/[0.07] dark:bg-zinc-950"
                }
              `}
            >
              <div className={`absolute inset-x-0 top-0 h-0.5 rounded-t-2xl bg-gradient-to-r ${colors.gradient} opacity-0 transition-opacity duration-200 group-hover:opacity-100`} />

              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${colors.icon}`}>
                <Icon className="h-5 w-5" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 dark:text-zinc-100 truncate leading-tight">
                  {hub.shortTitle}
                </p>
                <p className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${colors.badge}`}>
                  {allowedCount} modül
                </p>
              </div>

              <ArrowUpRight className={`absolute right-3 top-3 h-3.5 w-3.5 transition-all duration-200 ${isHovered ? "opacity-100 text-slate-500 dark:text-zinc-300" : "opacity-0"}`} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
