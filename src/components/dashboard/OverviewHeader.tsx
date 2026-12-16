import Link from "next/link";
import { Badge } from "@/components/Badge";
import { roleOption } from "@/lib/constants";
import type { TodaySection } from "@/lib/today-queue";
import { Sparkles, AlertCircle, AlertTriangle, Activity, Receipt, Landmark, HardHat } from "lucide-react";

interface OverviewHeaderProps {
  greeting: string;
  headline: string;
  subline: string;
  role: string;
  sections: TodaySection[];
  pipelineTotal?: number;
}

function countByTone(sections: TodaySection[], tone: "urgent" | "warning") {
  return sections.reduce(
    (n, s) => n + s.tasks.filter((t) => t.tone === tone).length,
    0,
  );
}

const NEW_MODULE_SHORTCUTS = [
  { label: "Hızlı Fiş", href: "/modul/finans/hizli-fis", icon: Receipt, color: "from-amber-400 to-orange-500", desc: "Masraf fişi gir" },
  { label: "Demirbaş",  href: "/modul/demirbas",         icon: HardHat,  color: "from-yellow-400 to-amber-500", desc: "Envanter takibi" },
  { label: "SGK & Vergi", href: "/modul/sgk-vergi",      icon: Landmark, color: "from-green-400 to-emerald-500", desc: "Beyanname takvimi" },
  { label: "Canlı İzleme", href: "/modul/canli-izleme",  icon: Activity, color: "from-teal-400 to-cyan-500", desc: "Tezgah durumları" },
];

export default function OverviewHeader({
  greeting,
  headline,
  subline,
  role,
  sections,
  pipelineTotal = 0,
}: OverviewHeaderProps) {
  const roleMeta = roleOption(role);
  const totalTasks = sections.reduce((n, s) => n + s.tasks.length, 0);
  const urgent = countByTone(sections, "urgent");
  const warning = countByTone(sections, "warning");
  const sectionCounts = sections
    .filter((s) => s.tasks.length > 0)
    .map((s) => ({ id: s.id, title: s.title, count: s.tasks.length }));

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 shadow-sm dark:border-white/[0.08]"
      style={{ background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 50%, #e0f2fe 100%)" }}
    >
      <div className="overflow-hidden rounded-2xl dark:[background:linear-gradient(135deg,#09090b_0%,#18181b_60%,#0c1a29_100%)]">

        <div className="h-1 w-full bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-600" />

        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-sky-500 dark:text-sky-400" />
                <p className="text-sm font-semibold text-sky-600 dark:text-sky-400">{greeting}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 md:text-3xl">
                  {headline}
                </h1>
                <Badge className={roleMeta.badge}>{roleMeta.label}</Badge>
              </div>
              <p className="mt-2 text-sm capitalize text-slate-500 dark:text-zinc-400">
                {subline}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <a href="#today-queue-section" title="Açık işlerin detaylarını görmek için tıklayın" className="group min-w-[80px] block rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 text-center backdrop-blur transition-all hover:scale-105 hover:bg-white hover:shadow-md dark:border-white/10 dark:bg-zinc-900/60 dark:hover:bg-zinc-800">
                <p className="text-2xl font-extrabold tabular-nums text-slate-900 transition-colors group-hover:text-sky-600 dark:text-zinc-100">{totalTasks}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">açık iş</p>
              </a>
              {pipelineTotal > 0 && totalTasks === 0 && (
                <div className="min-w-[80px] rounded-xl border border-sky-200/80 bg-sky-50/80 px-4 py-3 text-center dark:border-sky-500/20 dark:bg-sky-950/30">
                  <p className="text-2xl font-extrabold tabular-nums text-sky-700 dark:text-sky-300">{pipelineTotal}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-600/80 dark:text-sky-400">üretimde</p>
                </div>
              )}
              {urgent > 0 && (
                <a href="#today-queue-section" title="Acil işlerin detaylarını görmek için tıklayın" className="group min-w-[80px] block rounded-xl border border-rose-200/80 bg-rose-50/80 px-4 py-3 text-center transition-all hover:scale-105 hover:bg-rose-100 hover:shadow-md dark:border-rose-500/20 dark:bg-rose-950/30 dark:hover:bg-rose-900/50">
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <AlertCircle className="h-3.5 w-3.5 text-rose-500 transition-transform group-hover:scale-110" />
                    <p className="text-2xl font-extrabold tabular-nums text-rose-700 dark:text-rose-300">{urgent}</p>
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-500/80">acil</p>
                </a>
              )}
              {warning > 0 && (
                <a href="#today-queue-section" title="Uyarıların detaylarını görmek için tıklayın" className="group min-w-[80px] block rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-center transition-all hover:scale-105 hover:bg-amber-100 hover:shadow-md dark:border-amber-500/20 dark:bg-amber-950/30 dark:hover:bg-amber-900/50">
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 transition-transform group-hover:scale-110" />
                    <p className="text-2xl font-extrabold tabular-nums text-amber-800 dark:text-amber-300">{warning}</p>
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600/80">uyarı</p>
                </a>
              )}
            </div>
          </div>

          {sectionCounts.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {sectionCounts.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300"
                >
                  <span className="font-extrabold tabular-nums text-slate-900 dark:text-zinc-100">{s.count}</span>
                  {s.title}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 border-t border-slate-200/60 pt-5 dark:border-white/[0.07]">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-600">Öne çıkan modüller</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {NEW_MODULE_SHORTCUTS.map((m) => {
                const Icon = m.icon;
                return (
                  <Link
                    key={m.href}
                    href={m.href}
                    className="group flex items-center gap-3 rounded-xl border border-slate-200/60 bg-white/60 px-3 py-2.5 backdrop-blur transition hover:border-transparent hover:bg-white hover:shadow-sm dark:shadow-none dark:border-white/[0.06] dark:bg-zinc-900/50 dark:hover:bg-zinc-900"
                  >
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${m.color} text-white shadow-sm`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">{m.label}</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">{m.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
