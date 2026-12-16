import Link from "next/link";
import { Coins } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { sharedScope } from "@/lib/demo-scope";
import { moneyNum } from "@/lib/money";
import PersonelTabs from "../personel/PersonelTabs";
import ListFilter from "@/components/ListFilter";
import { dayEnd, dayStart, listTitle, matchesQuery, param } from "@/lib/list-search";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

const FILTER_LIMIT = 200;

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(n);
}

export default async function MaasAvansPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const shared = sharedScope(session);
  const sp = await searchParams;
  const q = param(sp.q);
  const donem = param(sp.donem);
  const from = param(sp.from);
  const to = param(sp.to);
  const fromDate = dayStart(from);
  const toDate = dayEnd(to);
  const filterActive = Boolean(q || donem || fromDate || toDate);
  const advancesFiltered = Boolean(q || fromDate || toDate);
  const salariesFiltered = Boolean(q || donem);

  const [allEmployees, periods] = await Promise.all([
    q ? prisma.employee.findMany({ where: shared, select: { id: true, fullName: true, code: true } }) : Promise.resolve([]),
    prisma.employeeSalary.findMany({ where: shared, distinct: ["period"], select: { period: true }, orderBy: { period: "desc" } }),
  ]);
  const employeeIds = q ? allEmployees.filter((e) => matchesQuery(q, [e.fullName, e.code])).map((e) => e.id) : null;

  const [advances, salaries] = await Promise.all([
    prisma.employeeAdvance.findMany({
      where: {
        ...shared,
        ...(employeeIds && { employeeId: { in: employeeIds } }),
        ...((fromDate || toDate) && {
          date: { ...(fromDate && { gte: fromDate }), ...(toDate && { lte: toDate }) },
        }),
      },
      include: { employee: { select: { id: true, fullName: true } } },
      orderBy: advancesFiltered ? { date: "desc" } : { createdAt: "desc" },
      take: advancesFiltered ? FILTER_LIMIT : 25,
    }),
    prisma.employeeSalary.findMany({
      where: {
        ...shared,
        ...(employeeIds && { employeeId: { in: employeeIds } }),
        ...(donem && { period: donem }),
      },
      include: { employee: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: salariesFiltered ? FILTER_LIMIT : 25,
    }),
  ]);

  return (
    <div className={ERP_PAGE}>
      <header className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-input)] text-slate-600 dark:text-zinc-300">
          <Coins className="h-5 w-5" />
        </div>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Bordro & Avans</h1>
          <p className={`text-sm ${ERP_MUTED}`}>
            Özet liste · eklemek için personel detayı → Maaş & avans sekmesi
          </p>
        </div>
      </header>

      <PersonelTabs active="bordro" role={session.role} />

      <ListFilter
        q={q}
        placeholder="Personel adı ya da kodu…"
        selects={[
          {
            name: "donem",
            label: "Maaş dönemi",
            value: donem,
            options: periods.map((p) => ({ value: p.period, label: p.period })),
          },
        ]}
        dateRange={{ label: "Avans tarihi", from, to }}
        resetHref="/modul/maas-avans"
        active={filterActive}
      />

      <div className="yan-yana grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section>
          <h2 className={`mb-2 text-sm font-semibold ${ERP_HEADING}`}>
            {salariesFiltered ? listTitle("Maaşlar", salaries.length) : "Maaşlar"}
          </h2>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Dönem</th>
                  <th className="text-right">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {salaries.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link
                        href={`/modul/personel/${s.employee.id}`}
                        className="hover:text-sky-600 hover:underline dark:hover:text-sky-400"
                      >
                        {s.employee.fullName}
                      </Link>
                    </td>
                    <td className={ERP_MUTED}>{s.period}</td>
                    <td className="text-right tabular-nums font-medium">{fmtTRY(moneyNum(s.amount))}</td>
                  </tr>
                ))}
                {salaries.length === 0 && (
                  <tr>
                    <td colSpan={3} className={`py-8 text-center ${ERP_MUTED}`}>
                      {salariesFiltered ? "Aramaya uyan kayıt yok." : "Kayıt yok."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className={`mb-2 text-sm font-semibold ${ERP_HEADING}`}>
            {advancesFiltered ? listTitle("Avanslar", advances.length) : "Avanslar"}
          </h2>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Tarih</th>
                  <th className="text-right">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {advances.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link
                        href={`/modul/personel/${a.employee.id}`}
                        className="hover:text-sky-600 hover:underline dark:hover:text-sky-400"
                      >
                        {a.employee.fullName}
                      </Link>
                    </td>
                    <td className={ERP_MUTED}>{fmtDate(a.date)}</td>
                    <td className="text-right tabular-nums font-medium">{fmtTRY(moneyNum(a.amount))}</td>
                  </tr>
                ))}
                {advances.length === 0 && (
                  <tr>
                    <td colSpan={3} className={`py-8 text-center ${ERP_MUTED}`}>
                      {advancesFiltered ? "Aramaya uyan kayıt yok." : "Kayıt yok."}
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
