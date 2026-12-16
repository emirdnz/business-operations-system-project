import Link from "next/link";
import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { sharedScope } from "@/lib/demo-scope";
import NewEmployeeForm from "./NewEmployeeForm";
import PersonelTabs from "./PersonelTabs";
import EmployeeActiveToggle from "./EmployeeActiveToggle";
import ListFilter from "@/components/ListFilter";
import { dayEnd, dayStart, matchesQuery, param, uniqueSorted } from "@/lib/list-search";
import {
  ERP_HEADING,
  ERP_MUTED,
  ERP_PAGE,
  ERP_TABLE,
  ERP_TABLE_WRAP,
} from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

function adderName(s: string | null) {
  return s ? s.split(" (")[0] : "";
}

export default async function PersonelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const shared = sharedScope(session);
  const sp = await searchParams;
  const q = param(sp.q);
  const gorev = param(sp.gorev);
  const ekleyen = param(sp.ekleyen);
  const durum = param(sp.durum);
  const from = param(sp.from);
  const to = param(sp.to);
  const employees = await prisma.employee.findMany({
    where: shared,
    orderBy: [{ active: "desc" }, { fullName: "asc" }],
    select: {
      id: true,
      code: true,
      fullName: true,
      title: true,
      phone: true,
      email: true,
      startDate: true,
      active: true,
      createdByName: true,
    },
  });

  const activeCount = employees.filter((e) => e.active).length;

  const fromDate = dayStart(from);
  const toDate = dayEnd(to);
  const filterActive = Boolean(q || gorev || ekleyen || durum || fromDate || toDate);
  const shown = employees.filter(
    (e) =>
      matchesQuery(q, [e.code, e.fullName, e.title, e.phone, e.email, adderName(e.createdByName)]) &&
      (!gorev || (e.title ?? "").trim() === gorev) &&
      (!ekleyen || adderName(e.createdByName) === ekleyen) &&
      (!durum || (durum === "aktif" ? e.active : !e.active)) &&
      (!fromDate || (e.startDate !== null && e.startDate >= fromDate)) &&
      (!toDate || (e.startDate !== null && e.startDate <= toDate)),
  );

  return (
    <div className={ERP_PAGE}>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-input)] text-slate-600 dark:text-zinc-300">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Personel</h1>
            <p className={`text-sm ${ERP_MUTED}`}>
              {employees.length} kayıt · {activeCount} aktif
              {filterActive && ` · ${shown.length} gösteriliyor`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NewEmployeeForm />
        </div>
      </header>

      <PersonelTabs active="calisanlar" role={session.role} />

      <ListFilter
        q={q}
        placeholder="Kod, ad soyad, görev, telefon, e-posta…"
        selects={[
          {
            name: "gorev",
            label: "Görev",
            value: gorev,
            options: uniqueSorted(employees.map((e) => e.title)).map((t) => ({ value: t, label: t })),
          },
          {
            name: "ekleyen",
            label: "Ekleyen",
            value: ekleyen,
            options: uniqueSorted(employees.map((e) => adderName(e.createdByName))).map((n) => ({ value: n, label: n })),
          },
          {
            name: "durum",
            label: "Durum",
            value: durum,
            options: [
              { value: "aktif", label: "Aktif" },
              { value: "pasif", label: "Pasif" },
            ],
          },
        ]}
        dateRange={{ label: "Giriş", from, to }}
        resetHref="/modul/personel"
        active={filterActive}
      />

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Kod</th>
              <th>Ad Soyad</th>
              <th>Görev</th>
              <th>İletişim</th>
              <th>Ekleyen</th>
              <th>Giriş</th>
              <th>Durum</th>
              <th className="text-right"> </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr key={e.id}>
                <td className={`font-mono text-xs ${ERP_MUTED}`}>{e.code}</td>
                <td className={`font-medium ${ERP_HEADING}`}>
                  <Link
                    href={`/modul/personel/${e.id}`}
                    className="transition hover:text-sky-600 hover:underline dark:hover:text-sky-400"
                  >
                    {e.fullName}
                  </Link>
                </td>
                <td>{e.title ?? "—"}</td>
                <td className={`text-xs ${ERP_MUTED}`}>
                  {e.phone || e.email ? (
                    <>
                      {e.phone && <p>{e.phone}</p>}
                      {e.email && <p className="truncate opacity-80">{e.email}</p>}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={`text-xs ${ERP_MUTED}`}>
                  {adderName(e.createdByName) || "—"}
                </td>
                <td className={ERP_MUTED}>{fmtDate(e.startDate)}</td>
                <td>
                  <EmployeeActiveToggle id={e.id} active={e.active} />
                </td>
                <td className="text-right">
                  <Link href={`/modul/personel/${e.id}`} className="erp-btn-secondary inline-flex px-3 py-1.5 text-xs">
                    Detay
                  </Link>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={8} className={`py-10 text-center ${ERP_MUTED}`}>
                  {employees.length === 0 ? "Henüz personel yok." : "Aramaya uyan personel yok."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
