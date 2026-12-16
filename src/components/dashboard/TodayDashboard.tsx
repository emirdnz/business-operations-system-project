import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Factory,
  FileSignature,
  FileText,
  Info,
  Plus,
  Receipt,
  ShoppingCart,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { getTodayQueue, getTodayGreeting, type TaskTone, type TodayTask } from "@/lib/today-queue";
import { loadDashboardData } from "@/lib/dashboard/load-dashboard";
import { shouldShowWidget, shouldShowDetailCharts } from "@/lib/dashboard/widget-registry";
import { fmtTRY, fmtMultiCurrency } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { moneyNum } from "@/lib/money";
import { computeCashBankSummary, foreignAmounts, CASH_MOVEMENT_WHERE } from "@/lib/finance-balance";
import FxTicker from "@/components/dashboard/FxTicker";
import type { SessionUser } from "@/lib/auth";
import { canAccessNavModule } from "@/lib/navigation";
import { demoFilter } from "@/lib/demo-scope";

const TONE_RANK: Record<TaskTone, number> = { urgent: 0, warning: 1, info: 2, neutral: 3 };
const TONE_DOT: Record<TaskTone, string> = {
  urgent: "bg-rose-500",
  warning: "bg-amber-500",
  info: "bg-sky-500",
  neutral: "bg-slate-300 dark:bg-zinc-600",
};
const LIST_LIMIT = 8;
const TREND_DAYS = 14;
const MACHINES_HREF = "/modul/makine-bakim";
const DAY_MS = 24 * 60 * 60 * 1000;

const CARD = "erp-card rounded-2xl";
const MUTED = "text-slate-500 dark:text-[var(--color-text-muted)]";
const HEADING = "text-slate-900 dark:text-[var(--color-heading)]";
const TASK_LIST =
  "divide-y divide-[var(--color-border-strong)]/60 rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-inset)]/50";

function Spark({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const step = 100 / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(22 - (v / max) * 18).toFixed(1)}`);
  const last = pts[pts.length - 1]?.split(",") ?? ["100", "22"];
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="h-6 w-full overflow-visible" role="img" aria-label={label}>
      <polyline points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-sky-500/70" />
      <circle cx={last[0]} cy={last[1]} r="2.2" className="fill-sky-500" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  href,
  alert = false,
  spark,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
  href: string;
  alert?: boolean;
  spark?: { values: number[]; label: string };
}) {
  return (
    <Link
      href={href}
      className={`${CARD} erp-card-interactive group flex min-w-0 flex-col gap-1.5 p-4 ${
        alert ? "!border-rose-300 dark:!border-rose-500/40" : ""
      }`}
    >
      <span className={`flex items-center gap-1.5 text-xs font-medium ${alert ? "text-rose-600 dark:text-rose-400" : MUTED}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className={`truncate text-2xl font-semibold tabular-nums tracking-tight ${alert ? "text-rose-600 dark:text-rose-400" : HEADING}`}>
        {value}
      </span>
      {spark && spark.values.some((v) => v > 0) ? <Spark {...spark} /> : null}
      {sub && <span className={`truncate text-xs ${MUTED}`}>{sub}</span>}
    </Link>
  );
}

function SectionTitle({ children, href, linkLabel }: { children: React.ReactNode; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className={`text-sm font-semibold ${HEADING}`}>{children}</h2>
      {href && (
        <Link href={href} className={`inline-flex items-center gap-1 text-xs font-medium ${MUTED} hover:text-slate-900 dark:hover:text-zinc-100`}>
          {linkLabel ?? "Tümü"} <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dailyCounts(dates: Date[], today: Date) {
  const first = today.getTime() - (TREND_DAYS - 1) * DAY_MS;
  const out = Array<number>(TREND_DAYS).fill(0);
  for (const d of dates) {
    const i = Math.round((startOfDay(d).getTime() - first) / DAY_MS);
    if (i >= 0 && i < TREND_DAYS) out[i] += 1;
  }
  return out;
}

async function loadExtras(isDemo: boolean, wantCash: boolean, wantQuotes: boolean, today: Date) {
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const trendStart = new Date(today.getTime() - (TREND_DAYS - 1) * DAY_MS);

  const [movements, newOrders, openQuotes, recentQuotes] = await Promise.all([
    wantCash
      ? prisma.financialMovement.findMany({
          where: {
            isDemo,
            deletedAt: null,
            ...CASH_MOVEMENT_WHERE,
          },
          select: { method: true, direction: true, amount: true, settled: true, bankAccountId: true, currency: true },
        })
      : Promise.resolve([]),
    prisma.order.findMany({ where: { isDemo, deletedAt: null, createdAt: { gte: trendStart } }, select: { createdAt: true } }),
    wantQuotes
      ? prisma.quote.findMany({
          where: { isDemo, deletedAt: null, status: { in: ["GONDERILDI", "REVIZE"] } },
          select: { totalAmount: true, currency: true },
        })
      : Promise.resolve([]),
    wantQuotes
      ? prisma.quote.findMany({
          where: { isDemo, deletedAt: null, createdAt: { gte: monthStart < trendStart ? monthStart : trendStart } },
          select: { status: true, createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  const byCurrency: Record<string, number> = {};
  for (const q of openQuotes) byCurrency[q.currency] = (byCurrency[q.currency] ?? 0) + moneyNum(q.totalAmount);
  const monthQuotes = recentQuotes.filter((q) => q.createdAt >= monthStart);

  return {
    cash: wantCash ? computeCashBankSummary(movements) : null,
    openQuoteCount: openQuotes.length,
    openQuoteValue: openQuotes.length > 0 ? fmtMultiCurrency(byCurrency) : "—",
    monthQuotes: monthQuotes.length,
    monthWon: monthQuotes.filter((q) => q.status === "KABUL").length,
    orderTrend: dailyCounts(newOrders.map((o) => o.createdAt), today),
    quoteTrend: dailyCounts(recentQuotes.filter((q) => q.createdAt >= trendStart).map((q) => q.createdAt), today),
  };
}

function TaskRow({ t }: { t: TodayTask & { tone: TaskTone; section: string } }) {
  return (
    <li className="group/row relative">
      <Link href={t.href} className="group flex items-center gap-3 px-3 py-2.5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[t.tone]}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-medium ${HEADING} group-hover:underline`}>{t.title}</span>
          <span className={`block truncate text-xs ${MUTED}`}>
            {t.section}
            {t.subtitle ? ` · ${t.subtitle}` : ""}
          </span>
        </span>
        {(t.badge || t.meta) && (
          <span
            className={`flex shrink-0 items-center gap-1 text-xs tabular-nums ${
              t.tone === "urgent" ? "font-semibold text-rose-600 dark:text-rose-400" : MUTED
            }`}
          >
            {t.badge ?? t.meta}
            {t.details && <Info className="h-3.5 w-3.5 opacity-60" aria-hidden />}
          </span>
        )}
      </Link>
      {t.details && (
        <div
          role="tooltip"
          className="pointer-events-none invisible absolute right-0 top-[calc(100%-4px)] z-20 w-72 translate-y-1 rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-3.5 opacity-0 shadow-[var(--shadow-elevated)] transition-all duration-150 group-hover/row:visible group-hover/row:translate-y-0 group-hover/row:opacity-100 group-focus-within/row:visible group-focus-within/row:translate-y-0 group-focus-within/row:opacity-100 dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
        >
          <p className={`truncate text-xs font-semibold ${HEADING}`}>{t.title}</p>
          {t.subtitle && <p className={`truncate text-xs ${MUTED}`}>{t.subtitle}</p>}
          <dl className="mt-2.5 space-y-1.5 border-t border-[var(--color-panel-border)] pt-2.5">
            {t.details.map((d) => (
              <div key={d.label} className="flex items-baseline justify-between gap-3 text-xs">
                <dt className={`shrink-0 ${MUTED}`}>{d.label}</dt>
                <dd
                  className={`text-right font-medium tabular-nums ${
                    d.label === "Gecikme" ? "text-rose-600 dark:text-rose-400" : HEADING
                  }`}
                >
                  {d.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </li>
  );
}
export default async function TodayDashboard({ session }: { session: SessionUser }) {
  const role = session.role;
  const showFinance = shouldShowWidget(role, "financeStrip");
  const showMachines = shouldShowWidget(role, "machineFloor");
  const showPipeline = shouldShowWidget(role, "productionPipeline");
  const canSell = ["ADMIN", "YONETIM", "SATIS"].includes(role);
  const canQuote = canSell && canAccessNavModule(role, "teklif");

  const today = startOfDay(new Date());
  const weekEnd = new Date(today.getTime() + 7 * DAY_MS);

  const [{ sections }, data, extras] = await Promise.all([
    getTodayQueue(session),
    loadDashboardData(session),
    loadExtras(demoFilter(session).isDemo, showFinance, canQuote, today),
  ]);

  const dateLabel = today.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const openOrders = data.pipeline.flatMap((s) => s.allOrders);
  const overdueCount = openOrders.filter((o) => o.overdue).length;
  const inProduction = data.pipelineSummary.byStatus["URETIMDE"]?.count ?? 0;
  const ordersCard = data.kpis.cards.find((c) => c.id === "active_orders");
  const monthlyCard = data.kpis.cards.find((c) => c.id === "monthly_invoices");
  const { machines, runningCount, downCount, total: machineTotal } = data.machineFloor;
  const idleCount = Math.max(0, machineTotal - runningCount - downCount);

  const vade = data.vade.items.map((i) => ({ ...i, day: startOfDay(i.dueDate) }));
  const byCurrency = (items: typeof vade) =>
    fmtMultiCurrency(
      items.reduce<Record<string, number>>((acc, i) => {
        acc[i.currency] = (acc[i.currency] ?? 0) + i.amount;
        return acc;
      }, {}),
    );
  const overdueIn = vade.filter((i) => i.direction === "GELIR" && i.day < today);
  const overdueInText = byCurrency(overdueIn);
  const weekInText = byCurrency(vade.filter((i) => i.direction === "GELIR" && i.day >= today && i.day < weekEnd));
  const weekOutText = byCurrency(vade.filter((i) => i.direction === "GIDER" && i.day >= today && i.day < weekEnd));

  const seen = new Set<string>();
  const tasks = sections
    .flatMap((s) => s.tasks.map((t) => ({ ...t, tone: (t.tone ?? "neutral") as TaskTone, section: s.title })))
    .sort((a, b) => TONE_RANK[a.tone] - TONE_RANK[b.tone])
    .filter((t) => {
      const key = `${t.href}|${t.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const shown = tasks.slice(0, LIST_LIMIT);
  const rest = tasks.slice(LIST_LIMIT);
  const KIND: [string, string][] = [
    ["qt-", "teklif"],
    ["ord-", "sipariş"],
    ["wo-", "iş emri"],
    ["inv-", "fatura"],
    ["mat-", "stok"],
    ["dn-", "irsaliye"],
    ["pr-", "satın alma"],
    ["crm-", "hatırlatma"],
    ["mac-", "makine"],
  ];
  const restCounts = new Map<string, number>();
  for (const t of rest) {
    const kind = KIND.find(([p]) => t.id.startsWith(p))?.[1] ?? "kayıt";
    restCounts.set(kind, (restCounts.get(kind) ?? 0) + 1);
  }
  const restSummary = [...restCounts].map(([k, n]) => `${n} ${k}`).join(", ");

  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today.getTime() + i * DAY_MS);
    const orders = openOrders.filter((o) => o.dueDate && startOfDay(new Date(o.dueDate)).getTime() === day.getTime());
    return { day, orders };
  });
  const weekTotal = week.reduce((s, d) => s + d.orders.length, 0);
  const heat = (n: number) =>
    n === 0 ? "" : n === 1 ? "bg-sky-500/10" : n <= 3 ? "bg-sky-500/20" : "bg-sky-500/35";

  const brief: { text: string; tone: TaskTone; href: string }[] = [];
  if (overdueCount > 0) brief.push({ text: `${overdueCount} siparişin termini geçti`, tone: "urgent", href: "/modul/siparis" });
  if (showMachines && downCount > 0) brief.push({ text: `${downCount} tezgâh arızalı`, tone: "urgent", href: MACHINES_HREF });
  if (showFinance && overdueIn.length > 0)
    brief.push({ text: `${overdueInText} alacağın vadesi geçti`, tone: "warning", href: "/modul/finans" });
  if (week[0].orders.length > 0) brief.push({ text: `Bugün ${week[0].orders.length} teslimat var`, tone: "info", href: "/modul/siparis" });
  if (canQuote && extras.openQuoteCount > 0)
    brief.push({ text: `${extras.openQuoteCount} teklif cevap bekliyor`, tone: "info", href: "/modul/teklif" });

  const kpiCount = 3 + (showMachines ? 1 : 0) + (canQuote || showFinance ? 1 : 0) + (showFinance ? 1 : 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm ${MUTED}`}>
            <span className="capitalize">{dateLabel}</span>
            <FxTicker />
          </p>
          <h1 className={`mt-1 text-xl font-semibold tracking-tight ${HEADING}`}>{getTodayGreeting(session.fullName)}</h1>
          <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Bugünün özeti">
            {brief.length === 0 ? (
              <li className={`inline-flex items-center gap-1.5 text-xs ${MUTED}`}>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Her şey yolunda görünüyor.
              </li>
            ) : (
              brief.slice(0, 4).map((b) => (
                <li key={b.text}>
                  <Link
                    href={b.href}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-panel-border)] bg-[var(--color-panel)] px-2.5 py-1 text-xs text-slate-700 transition-colors hover:border-[var(--color-border-strong)] dark:text-zinc-300"
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[b.tone]}`} aria-hidden />
                    {b.text}
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          {canSell && (
            <>
              <Link href="/modul/siparis" className="erp-btn-primary !py-1.5 text-sm">
                <Plus className="h-4 w-4" /> Sipariş
              </Link>
              {canQuote && (
                <Link href="/modul/teklif" className="erp-btn-secondary !py-1.5 text-sm">
                  <Plus className="h-4 w-4" /> Teklif
                </Link>
              )}
            </>
          )}
          {showFinance && (
            <Link href="/modul/finans/hizli-fis" className="erp-btn-secondary !py-1.5 text-sm">
              <Receipt className="h-4 w-4" /> Hızlı fiş
            </Link>
          )}
          {!canSell && showMachines && (
            <Link href="/modul/is-emri" className="erp-btn-secondary !py-1.5 text-sm">
              <Wrench className="h-4 w-4" /> İş emirleri
            </Link>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${kpiCount >= 6 ? "xl:grid-cols-6" : kpiCount === 5 ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
        <Kpi
          icon={ShoppingCart}
          label="Açık sipariş"
          value={String(data.pipelineSummary.totalOpen)}
          sub={ordersCard?.sub}
          href="/modul/siparis"
          spark={{ values: extras.orderTrend, label: "Son 14 günde gelen sipariş" }}
        />
        <Kpi
          icon={AlertTriangle}
          label="Termini geçen"
          value={String(overdueCount)}
          sub={overdueCount > 0 ? "Hemen bakılmalı" : "Geciken yok"}
          href="/modul/siparis"
          alert={overdueCount > 0}
        />
        <Kpi icon={Factory} label="Üretimde" value={String(inProduction)} sub="sipariş" href="/modul/uretim-takip" />
        {showMachines && (
          <Kpi
            icon={Wrench}
            label="Tezgâhlar"
            value={machineTotal === 0 ? "—" : `${runningCount} / ${machineTotal}`}
            sub={downCount > 0 ? `${downCount} arızalı` : "çalışan / toplam"}
            href={MACHINES_HREF}
            alert={downCount > 0}
          />
        )}
        {canQuote ? (
          <Kpi
            icon={FileSignature}
            label="Bekleyen teklif"
            value={extras.openQuoteValue}
            sub={`${extras.openQuoteCount} teklif · bu ay ${extras.monthWon}/${extras.monthQuotes} onay`}
            href="/modul/teklif"
            spark={{ values: extras.quoteTrend, label: "Son 14 günde verilen teklif" }}
          />
        ) : (
          showFinance && <Kpi icon={FileText} label="Bu ay fatura" value={monthlyCard?.value ?? "—"} sub={data.kpis.monthLabel} href="/modul/fatura" />
        )}
        {showFinance && (
          <Kpi
            icon={Wallet}
            label="Vadesi geçen alacak"
            value={overdueIn.length > 0 ? overdueInText : "—"}
            sub={overdueIn.length > 0 ? `${overdueIn.length} kalem` : "Geciken alacak yok"}
            href="/modul/finans"
            alert={overdueIn.length > 0}
          />
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className={`${CARD} p-5 lg:col-span-2`}>
          <SectionTitle>Dikkat isteyenler</SectionTitle>
          {tasks.length === 0 ? (
            <p className={`flex items-center gap-2 py-6 text-sm ${MUTED}`}>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Bugün acil bir şey yok.
            </p>
          ) : (
            <>
              <ul className={TASK_LIST}>
                {shown.map((t) => (
                  <TaskRow key={`${t.href}|${t.title}`} t={t} />
                ))}
              </ul>
              {rest.length > 0 && (
                <details className="mt-1">
                  <summary className={`cursor-pointer py-2 text-xs font-medium ${MUTED} hover:text-slate-900 dark:hover:text-zinc-100`}>
                    {rest.length} kayıt daha: {restSummary}
                  </summary>
                  <ul className={TASK_LIST}>
                    {rest.map((t) => (
                      <TaskRow key={`${t.href}|${t.title}`} t={t} />
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </section>

        <div className="space-y-5">
          {showFinance && extras.cash && (
            <section className={`${CARD} p-5`}>
              <SectionTitle href="/modul/finans">Nakit</SectionTitle>
              <p className={`text-xs ${MUTED}`}>Kasa + banka</p>
              <p className={`text-2xl font-semibold tabular-nums tracking-tight ${extras.cash.grandTotal < 0 ? "text-rose-600 dark:text-rose-400" : HEADING}`}>
                {fmtTRY(extras.cash.grandTotal)}
              </p>
              {Object.keys(foreignAmounts(extras.cash.foreign)).length > 0 && (
                <p className={`text-xs tabular-nums ${MUTED}`}>
                  + {fmtMultiCurrency(foreignAmounts(extras.cash.foreign))}
                </p>
              )}
              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--color-panel-border)] pt-3 text-xs">
                <div>
                  <dt className={MUTED}>7 gün içinde tahsilat</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {weekInText === "—" ? "—" : `+${weekInText}`}
                  </dd>
                </div>
                <div>
                  <dt className={MUTED}>7 gün içinde ödeme</dt>
                  <dd className={`mt-0.5 font-semibold tabular-nums ${HEADING}`}>{weekOutText === "—" ? "—" : `−${weekOutText}`}</dd>
                </div>
              </dl>
              {canQuote && (
                <p className={`mt-3 text-xs ${MUTED}`}>
                  Bu ay kesilen fatura: <span className={`font-medium ${HEADING}`}>{monthlyCard?.value ?? "—"}</span>
                </p>
              )}
            </section>
          )}

          {showMachines && (
            <section className={`${CARD} !mt-0 p-5`}>
              <SectionTitle href={MACHINES_HREF}>Atölye</SectionTitle>
              {machineTotal === 0 ? (
                <p className={`text-sm ${MUTED}`}>Tanımlı tezgâh yok.</p>
              ) : (
                <>
                  <div className={`mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs ${MUTED}`}>
                    <span>{runningCount} çalışıyor</span>
                    <span>{idleCount} boşta</span>
                    {downCount > 0 && <span className="font-medium text-rose-600 dark:text-rose-400">{downCount} arızalı</span>}
                  </div>
                  <ul className="grid grid-cols-2 gap-2">
                    {machines.slice(0, 6).map((m) => {
                      const state = m.down ? "Arızalı" : m.running ? "Çalışıyor" : "Boşta";
                      const bar = m.down ? "bg-rose-500" : m.running ? "bg-emerald-500" : "bg-slate-300 dark:bg-zinc-600";
                      return (
                        <li key={m.id}>
                          <Link
                            href={MACHINES_HREF}
                            title={`${m.name || m.code} · ${state}${m.activeWorkOrderNo ? ` · ${m.activeWorkOrderNo}` : ""}`}
                            className="relative block overflow-hidden rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-input)] px-2.5 pb-2 pt-3 transition-colors hover:border-[var(--color-border-strong)]"
                          >
                            <span className={`absolute inset-x-0 top-0 h-1 ${bar}`} aria-hidden />
                            <span className={`block truncate text-xs font-medium ${HEADING}`}>{m.name || m.code}</span>
                            <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                              <span className={`flex items-center gap-1 ${m.down ? "text-rose-600 dark:text-rose-400" : MUTED}`}>
                                {m.running && (
                                  <span className="relative flex h-1.5 w-1.5">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
                                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  </span>
                                )}
                                {state}
                              </span>
                              <span className={`truncate font-mono ${MUTED}`}>{m.activeWorkOrderNo ?? ""}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  {machines.length > 6 && <p className={`mt-2 text-xs ${MUTED}`}>+{machines.length - 6} tezgâh</p>}
                </>
              )}
            </section>
          )}
        </div>
      </div>

      <div className={`grid gap-5 ${showPipeline ? "lg:grid-cols-3" : ""}`}>
        {showPipeline && (
          <section className={`${CARD} p-5`}>
            <SectionTitle href="/modul/siparis">Sipariş hattı</SectionTitle>
            <ol className="relative flex items-start justify-between">
              <span className="absolute left-4 right-4 top-4 h-px bg-[var(--color-panel-border)]" aria-hidden />
              {data.pipeline.map((s) => (
                <li key={s.id} className="relative flex w-0 flex-1 flex-col items-center gap-1.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm font-semibold tabular-nums ${
                      s.count > 0
                        ? "border-sky-500/50 bg-[var(--color-panel)] text-slate-900 ring-4 ring-sky-500/10 dark:text-[var(--color-heading)]"
                        : `border-[var(--color-panel-border)] bg-[var(--color-panel)] ${MUTED}`
                    }`}
                  >
                    {s.count}
                  </span>
                  <span className={`max-w-full truncate text-[11px] ${MUTED}`}>{s.label}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className={`${CARD} !mt-0 p-5 ${showPipeline ? "lg:col-span-2" : ""}`}>
          <SectionTitle href="/modul/siparis" linkLabel="Siparişler">
            <span className="inline-flex items-center gap-2">
              <CalendarClock className="h-4 w-4" /> Bu hafta teslim edilecekler
              <span className={`font-normal ${MUTED}`}>· {weekTotal} sipariş</span>
            </span>
          </SectionTitle>
          <ol className="grid grid-cols-7 gap-1.5">
            {week.map(({ day, orders }, i) => (
              <li
                key={day.toISOString()}
                title={orders.map((o) => `${o.orderNo} · ${o.customerName}`).join("\n") || undefined}
                className={`rounded-lg border px-2 py-2 ${heat(orders.length)} ${
                  i === 0 ? "border-slate-400 dark:border-zinc-500" : "border-[var(--color-panel-border)]"
                }`}
              >
                <span className={`block truncate text-[11px] capitalize ${MUTED}`}>
                  {i === 0 ? "Bugün" : day.toLocaleDateString("tr-TR", { weekday: "short" })} {day.getDate()}
                </span>
                <span className={`block text-lg font-semibold tabular-nums ${orders.length > 0 ? HEADING : MUTED}`}>{orders.length}</span>
                {orders[0] && <span className={`block truncate text-[11px] ${MUTED}`}>{orders[0].customerName}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {shouldShowDetailCharts(session) && (
        <p className={`text-xs ${MUTED}`}>
          Ayrıntılı grafikler ve aylık rakamlar:{" "}
          <Link href="/modul/dashboard" className="font-medium underline-offset-2 hover:underline">
            Raporlar → Panel
          </Link>
        </p>
      )}
    </div>
  );
}
