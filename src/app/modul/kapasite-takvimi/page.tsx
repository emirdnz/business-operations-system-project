import Link from "next/link";
import { ArrowLeft, CalendarDays, Trash2, Cpu, UserCheck, TrendingUp, Clock, Settings } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getWeekStart, getWeekDays, toDateKey, addDays } from "@/lib/capacity/week";
import CapacityWeekGantt, { type GanttBar } from "@/components/capacity/CapacityWeekGantt";
import WeekNavigator from "@/components/capacity/WeekNavigator";
import NewShiftForm from "./NewShiftForm";
import { deleteShiftAssignment } from "./actions";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(d);
}

export default async function KapasiteTakvimiPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const weekStart = week ? getWeekStart(new Date(week)) : getWeekStart(new Date());
  const weekEnd = addDays(weekStart, 6);
  const weekDays = getWeekDays(weekStart).map(toDateKey);
  const weekStartKey = toDateKey(weekStart);

  const [assignments, employees, machines, workOrders, shiftTemplates, routingSteps, calendar] =
    await Promise.all([
      prisma.shiftAssignment.findMany({
        where: { date: { gte: weekStart, lte: weekEnd } },
        include: {
          employee: true,
          machine: true,
          workOrder: true,
          shiftTemplate: true,
        },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
      prisma.employee.findMany({ where: { active: true } }),
      prisma.machine.findMany({
        where: { status: { notIn: ["HURDA", "SATILDI"] } },
        orderBy: { code: "asc" },
      }),
      prisma.workOrder.findMany({ where: { status: { in: ["BEKLIYOR", "URETIMDE"] } } }),
      prisma.shiftTemplate.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.routingStep.findMany({
        where: {
          plannedStart: { not: null },
          OR: [
            { plannedStart: { gte: weekStart, lte: addDays(weekEnd, 1) } },
            { plannedEnd: { gte: weekStart, lte: addDays(weekEnd, 1) } },
            {
              AND: [
                { plannedStart: { lt: weekStart } },
                { plannedEnd: { gt: addDays(weekEnd, 1) } }
              ]
            }
          ],
          machineId: { not: null },
        },
        include: { workOrder: { select: { id: true, workOrderNo: true } } },
      }),
      prisma.factoryCalendar.findUnique({ where: { id: "default" } }),
    ]);

  const defaultNet = shiftTemplates[0]?.netMinutes ?? 540;

  const machineRows = machines.map((m) => ({
    id: m.id,
    name: `${m.name} (${m.code})`,
  }));

  const ganttBars: GanttBar[] = [];

  for (const s of assignments) {
    if (!s.machineId) continue;
    ganttBars.push({
      id: `a-${s.id}`,
      machineId: s.machineId,
      dateKey: toDateKey(s.date),
      label: s.workOrder?.workOrderNo ?? s.shiftTemplate.code,
      sublabel: s.employee?.fullName ?? undefined,
      minutes: s.plannedNetMinutes ?? undefined,
      kind: "assignment",
      href: s.workOrderId ? `/modul/is-emri/${s.workOrderId}` : undefined,
    });
  }

  for (const step of routingSteps) {
    if (!step.machineId || !step.plannedStart) continue;

    const start = new Date(step.plannedStart);
    const end = step.plannedEnd ? new Date(step.plannedEnd) : new Date(step.plannedStart);

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
    const minutesPerDay = step.estimatedMinutes ? Math.round(step.estimatedMinutes / totalDays) : undefined;

    let current = new Date(start);
    let dayIndex = 0;

    while (current <= end) {
      ganttBars.push({
        id: `r-${step.id}-${dayIndex}`,
        machineId: step.machineId,
        dateKey: toDateKey(current),
        label: step.name + (totalDays > 1 ? ` (${dayIndex + 1}/${totalDays})` : ""),
        sublabel: step.workOrder.workOrderNo,
        minutes: minutesPerDay,
        kind: "routing",
        href: `/modul/is-emri/${step.workOrder.id}`,
      });
      current = addDays(current, 1);
      dayIndex++;
      if (dayIndex > 365) break;
    }
  }

  const cards = [
    { label: "Haftalık Atama", value: `${assignments.length}`, icon: Clock, color: "from-sky-500 to-blue-600" },
    { label: "Aktif Makineler", value: `${machines.length} CNC`, icon: Cpu, color: "from-emerald-500 to-green-600" },
    { label: "Personel Sayısı", value: `${employees.length} Çalışan`, icon: UserCheck, color: "from-violet-500 to-purple-600" },
    { label: "Açık İş Emri", value: `${workOrders.length} İş`, icon: TrendingUp, color: "from-amber-500 to-orange-600" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
          <ArrowLeft className="h-4 w-4" />
          Genel Bakış
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/modul/ayarlar/fabrika-takvimi"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300"
          >
            <Settings className="h-4 w-4" />
            Fabrika Takvimi
          </Link>
          <NewShiftForm
            employees={employees.map((e) => ({ id: e.id, name: e.fullName }))}
            machines={machines.map((m) => ({ id: m.id, name: `${m.brand} ${m.model} (${m.name})` }))}
            workOrders={workOrders.map((w) => ({ id: w.id, name: w.workOrderNo }))}
            shiftTemplates={shiftTemplates.map((t) => ({ id: t.id, name: `${t.name} (${t.startTime}–${t.endTime})` }))}
          />
        </div>
      </div>

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-zinc-100">
            <CalendarDays className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Kapasite Takvimi</h1>
            <p className="text-sm text-slate-500">
              Mod C — makine kısıtlı planlama
              {calendar && !calendar.saturdayWorking && !calendar.sundayWorking ? " · Cumartesi/Pazar kapalı" : ""}
            </p>
          </div>
        </div>
        <WeekNavigator weekStart={weekStartKey} />
      </header>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="erp-card rounded-2xl p-5">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)]">{c.value}</p>
              <p className="text-sm text-slate-500">{c.label}</p>
            </div>
          );
        })}
      </section>

      <section className="mb-8 erp-card rounded-2xl p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Haftalık Gantt — Makine Doluluk</h2>
        {machineRows.length > 0 ? (
          <CapacityWeekGantt
            machines={machineRows}
            weekDays={weekDays}
            bars={ganttBars}
            netMinutesPerShift={defaultNet}
          />
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">Aktif makine bulunamadı.</p>
        )}
      </section>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Vardiya Atamaları (Liste)</h2>
      <div className="overflow-x-auto erp-card rounded-2xl">
        <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tarih</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Vardiya</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Çalışan</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tezgah</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">İş Emri</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Net Dk</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Durum</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((s) => (
              <tr key={s.id} className="transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-mono text-xs text-slate-600 dark:border-[var(--color-panel-border)] dark:text-zinc-400">
                  {fmtDate(s.date)}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-700 dark:border-[var(--color-panel-border)] dark:text-zinc-300">
                  {s.shiftTemplate.name}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-medium text-slate-800 dark:border-[var(--color-panel-border)] dark:text-zinc-200">
                  {s.employee?.fullName ?? "—"}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-700 dark:border-[var(--color-panel-border)] dark:text-zinc-300">
                  {s.machine ? `${s.machine.brand} ${s.machine.model}` : "—"}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-600 dark:border-[var(--color-panel-border)] dark:text-zinc-400">
                  {s.workOrder ? (
                    <Link href={`/modul/is-emri/${s.workOrder.id}`} className="text-sky-600 hover:text-sky-500 hover:underline">
                      {s.workOrder.workOrderNo}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-500 dark:border-[var(--color-panel-border)] dark:text-zinc-500">
                  {s.plannedNetMinutes ?? "—"}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-500 dark:border-[var(--color-panel-border)] dark:text-zinc-500">
                  {s.status}
                </td>
                <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-right dark:border-[var(--color-panel-border)]">
                  <form action={deleteShiftAssignment.bind(null, s.id)}>
                    <button
                      type="submit"
                      className="rounded-lg p-1.5 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/20"
                      title="Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {assignments.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-16 text-center text-slate-400">
                  Bu hafta için planlı atama yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
