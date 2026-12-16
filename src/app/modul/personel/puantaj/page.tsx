import Link from "next/link";
import { Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import PuantajForm from "./PuantajForm";
import PersonelTabs from "../PersonelTabs";
import ListFilter from "@/components/ListFilter";
import { dayEnd, dayStart, listTitle, matchesQuery, param } from "@/lib/list-search";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

const LEAVE_STATUS_LABEL: Record<string, string> = {
  ONAYLANDI: "Onaylandı",
  BEKLIYOR: "Bekliyor",
  REDDEDILDI: "Reddedildi",
  IPTAL: "İptal",
};
const FILTER_LIMIT = 200;

export default async function PuantajPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN"]);
  const sp = await searchParams;
  const q = param(sp.q);
  const vardiya = param(sp.vardiya);
  const makine = param(sp.makine);
  const izin = param(sp.izin);
  const from = param(sp.from);
  const to = param(sp.to);
  const fromDate = dayStart(from);
  const toDate = dayEnd(to);
  const filterActive = Boolean(q || vardiya || makine || izin || fromDate || toDate);
  const shiftsFiltered = Boolean(q || vardiya || makine || fromDate || toDate);
  const leavesFiltered = Boolean(q || izin || fromDate || toDate);

  const [allEmployees, allMachines, allTemplates, leaveStatuses, employees, machines, shiftTemplates] =
    await Promise.all([
      prisma.employee.findMany({
        where: { isDemo: scope.isDemo, deletedAt: null },
        select: { id: true, fullName: true, code: true },
      }),
      prisma.machine.findMany({ where: { isDemo: scope.isDemo }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      prisma.shiftTemplate.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
      prisma.employeeLeave.findMany({ where: { isDemo: scope.isDemo }, distinct: ["status"], select: { status: true } }),
      prisma.employee.findMany({
        where: { isDemo: scope.isDemo, active: true, deletedAt: null },
        select: { id: true, fullName: true, code: true, title: true },
        orderBy: { fullName: "asc" },
      }),
      prisma.machine.findMany({
        where: { isDemo: scope.isDemo, status: "AKTIF" },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
      prisma.shiftTemplate.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    ]);
  const employeeIds = q ? allEmployees.filter((e) => matchesQuery(q, [e.fullName, e.code])).map((e) => e.id) : null;
  const dateRange = fromDate || toDate ? { ...(fromDate && { gte: fromDate }), ...(toDate && { lte: toDate }) } : null;

  const [recentShifts, recentLeaves] = await Promise.all([
    prisma.shiftAssignment.findMany({
      where: {
        isDemo: scope.isDemo,
        ...(employeeIds && { employeeId: { in: employeeIds } }),
        ...(vardiya && { shiftTemplateId: vardiya }),
        ...(makine && { machineId: makine }),
        ...(dateRange && { date: dateRange }),
      },
      orderBy: { date: "desc" },
      take: shiftsFiltered ? FILTER_LIMIT : 15,
      include: {
        employee: { select: { fullName: true } },
        machine: { select: { name: true } },
        shiftTemplate: { select: { name: true } },
      },
    }),
    prisma.employeeLeave.findMany({
      where: {
        isDemo: scope.isDemo,
        ...(employeeIds && { employeeId: { in: employeeIds } }),
        ...(izin && { status: izin }),
        ...(toDate && { startDate: { lte: toDate } }),
        ...(fromDate && { endDate: { gte: fromDate } }),
      },
      orderBy: { createdAt: "desc" },
      take: leavesFiltered ? FILTER_LIMIT : 10,
      include: { employee: { select: { fullName: true, id: true } } },
    }),
  ]);

  function fmtDate(d: Date) {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
  }

  return (
    <div className={ERP_PAGE}>
      <header className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-input)] text-slate-600 dark:text-zinc-300">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Puantaj & Vardiya</h1>
          <p className={`text-sm ${ERP_MUTED}`}>Günlük vardiya girişi · son izinler</p>
        </div>
      </header>

      <PersonelTabs active="puantaj" role={session.role} />

      <PuantajForm employees={employees} machines={machines} shiftTemplates={shiftTemplates} />

      <ListFilter
        q={q}
        placeholder="Personel adı ya da kodu…"
        selects={[
          {
            name: "vardiya",
            label: "Vardiya",
            value: vardiya,
            options: allTemplates.map((t) => ({ value: t.id, label: t.name })),
          },
          {
            name: "makine",
            label: "Makine",
            value: makine,
            options: allMachines.map((m) => ({ value: m.id, label: m.name })),
          },
          {
            name: "izin",
            label: "İzin durumu",
            value: izin,
            options: leaveStatuses.map((l) => ({ value: l.status, label: LEAVE_STATUS_LABEL[l.status] ?? l.status })),
          },
        ]}
        dateRange={{ label: "Tarih", from, to }}
        resetHref="/modul/personel/puantaj"
        active={filterActive}
      />

      <div className="yan-yana grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section>
          <h2 className={`mb-2 text-sm font-semibold ${ERP_HEADING}`}>
            {shiftsFiltered ? listTitle("Vardiyalar", recentShifts.length) : "Son vardiyalar"}
          </h2>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Tarih</th>
                  <th>Vardiya</th>
                  <th>Makine</th>
                </tr>
              </thead>
              <tbody>
                {recentShifts.map((s) => (
                  <tr key={s.id}>
                    <td>{s.employee?.fullName}</td>
                    <td className={ERP_MUTED}>{fmtDate(s.date)}</td>
                    <td>{s.shiftTemplate.name}</td>
                    <td className={ERP_MUTED}>{s.machine?.name || "—"}</td>
                  </tr>
                ))}
                {recentShifts.length === 0 && (
                  <tr>
                    <td colSpan={4} className={`py-8 text-center ${ERP_MUTED}`}>
                      {shiftsFiltered ? "Aramaya uyan vardiya yok." : "Kayıt yok."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className={`mb-2 text-sm font-semibold ${ERP_HEADING}`}>
            {leavesFiltered ? listTitle("İzinler", recentLeaves.length) : "Son izinler"}
          </h2>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Aralık</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {recentLeaves.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <Link
                        href={`/modul/personel/${l.employee.id}`}
                        className="hover:text-sky-600 hover:underline dark:hover:text-sky-400"
                      >
                        {l.employee.fullName}
                      </Link>
                    </td>
                    <td className={ERP_MUTED}>
                      {fmtDate(l.startDate)} – {fmtDate(l.endDate)}
                    </td>
                    <td className="text-xs">{LEAVE_STATUS_LABEL[l.status] ?? l.status}</td>
                  </tr>
                ))}
                {recentLeaves.length === 0 && (
                  <tr>
                    <td colSpan={3} className={`py-8 text-center ${ERP_MUTED}`}>
                      {leavesFiltered ? "Aramaya uyan izin yok." : "Kayıt yok. İzin personel detayından eklenir."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
