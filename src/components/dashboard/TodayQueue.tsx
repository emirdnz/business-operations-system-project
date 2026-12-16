import Link from "next/link";
import {
  ArrowRight,
  Inbox,
  AlertTriangle,
  Factory,
  ShoppingCart,
  Package,
  Banknote,
  AlertCircle,
  ClipboardList,
  Cog,
  Wrench,
  Users,
  FileText,
  Truck,
  Clock,
  Calendar,
  type LucideIcon,
} from "lucide-react";
import type { TodaySection, TaskTone } from "@/lib/today-queue";

const TONE_STYLES: Record<TaskTone, string> = {
  urgent: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  info: "bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300",
  neutral: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const SECTION_META: Record<string, { icon: LucideIcon; ring: string; header: string }> = {
  urgent: {
    icon: AlertTriangle,
    ring: "border-rose-200/80 dark:border-rose-500/25",
    header: "bg-rose-50/80 dark:bg-rose-950/20",
  },
  production: {
    icon: Factory,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  sales: {
    icon: ShoppingCart,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  supply: {
    icon: Package,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  finance: {
    icon: Banknote,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  critical: {
    icon: AlertCircle,
    ring: "border-amber-200/80 dark:border-amber-500/20",
    header: "bg-amber-50/50 dark:bg-amber-950/15",
  },
  purchases: {
    icon: ClipboardList,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  workorders: {
    icon: Cog,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  machines: {
    icon: Wrench,
    ring: "border-rose-200/60 dark:border-rose-500/20",
    header: "bg-rose-50/40 dark:bg-rose-950/15",
  },
  crm: {
    icon: Users,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  quotes: {
    icon: FileText,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  orders: {
    icon: Truck,
    ring: "border-slate-200/80 dark:border-white/[0.08]",
    header: "bg-slate-50/50 dark:bg-zinc-900/30",
  },
  billing: {
    icon: FileText,
    ring: "border-indigo-200/80 dark:border-indigo-500/20",
    header: "bg-indigo-50/50 dark:bg-indigo-950/15",
  },
  overdue: {
    icon: Clock,
    ring: "border-rose-200/60 dark:border-rose-500/20",
    header: "bg-rose-50/40 dark:bg-rose-950/15",
  },
  "due-soon": {
    icon: Calendar,
    ring: "border-amber-200/60 dark:border-amber-500/20",
    header: "bg-amber-50/40 dark:bg-amber-950/15",
  },
};

const DEFAULT_META = {
  icon: Inbox,
  ring: "border-slate-200/80 dark:border-white/[0.08]",
  header: "bg-slate-50/50 dark:bg-zinc-900/30",
};

interface TodayQueueProps {
  sections: TodaySection[];
}

function SectionCard({ section }: { section: TodaySection }) {
  const meta = SECTION_META[section.id] ?? DEFAULT_META;
  const Icon = meta.icon;
  const isUrgent = section.id === "urgent";

  return (
    <article
      className={`overflow-hidden rounded-2xl border ${meta.ring} bg-white shadow-sm dark:bg-zinc-950 ${isUrgent ? "lg:col-span-2" : ""}`}
    >
      <div className={`flex items-center justify-between gap-3 border-b border-inherit px-4 py-3 ${meta.header}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              isUrgent
                ? "bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
                : "bg-white text-slate-500 dark:bg-zinc-900 dark:text-zinc-400"
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">{section.title}</h3>
            <p className="truncate text-[11px] text-slate-500 dark:text-zinc-500">{section.hint}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {section.tasks.length > 0 && (
            <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-600 dark:bg-zinc-900 dark:text-zinc-300">
              {section.tasks.length}
            </span>
          )}
          {section.hubHref && (
            <Link
              href={section.hubHref}
              className="text-[11px] font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400"
            >
              Tümü →
            </Link>
          )}
        </div>
      </div>

      <div className="p-3">
        {section.tasks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-zinc-500">
            {section.emptyMessage || "Kayıt yok."}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {section.tasks.map((task) => (
              <li key={task.id}>
                <Link
                  href={task.href}
                  className="group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition hover:border-sky-200 hover:bg-sky-50/50 dark:hover:border-sky-500/20 dark:hover:bg-sky-950/20"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900 group-hover:text-sky-700 dark:text-zinc-100 dark:group-hover:text-sky-300">
                        {task.title}
                      </p>
                      {task.badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            TONE_STYLES[task.tone ?? "neutral"]
                          }`}
                        >
                          {task.badge}
                        </span>
                      )}
                    </div>
                    {task.subtitle && (
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-zinc-500">{task.subtitle}</p>
                    )}
                  </div>
                  {task.meta && (
                    <span className="hidden shrink-0 text-[11px] text-slate-400 sm:block dark:text-zinc-500">
                      {task.meta}
                    </span>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-500" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export default function TodayQueue({ sections }: TodayQueueProps) {
  const visible = sections.filter((s) => s.tasks.length > 0 || s.emptyMessage);

  if (visible.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-12 text-center dark:border-white/10 dark:bg-zinc-950/50">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
          <Inbox className="h-7 w-7" />
        </div>
        <p className="mt-4 font-semibold text-slate-800 dark:text-zinc-200">Her şey yolunda görünüyor</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-500">
          Bugün için bekleyen iş yok. Yeni sipariş veya iş emri geldiğinde burada listelenir.
        </p>
      </div>
    );
  }

  const urgentSection = visible.find((s) => s.id === "urgent");
  const otherSections = visible.filter((s) => s.id !== "urgent");

  return (
    <div className="space-y-4">
      {urgentSection && (
        <div className="grid grid-cols-1">
          <SectionCard section={urgentSection} />
        </div>
      )}
      {otherSections.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {otherSections.map((section) => (
            <SectionCard key={section.id} section={section} />
          ))}
        </div>
      )}
    </div>
  );
}
