import Link from "next/link";
import { ArrowLeft, User, Calendar, CreditCard, Clock, Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { notFound } from "next/navigation";
import { fmtMoney } from "@/lib/money";
import HRActions from "./HRActions";
import EmployeeCrudBar from "./EmployeeCrudBar";
import EmployeeDocumentsPanel from "./EmployeeDocumentsPanel";
import { ERP_CARD_PAD, ERP_HEADING, ERP_MUTED } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(d);
}

function toDateInput(d: Date | null) {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

function maskTcNo(tc: string | null | undefined): string | null {
  if (!tc) return null;
  const digits = tc.replace(/\D/g, "");
  if (digits.length < 2) return "***********";
  return `${"*".repeat(Math.max(0, digits.length - 2))}${digits.slice(-2)}`;
}

const TAB_IDS = ["ozluk", "izin", "maas"] as const;
type TabId = (typeof TAB_IDS)[number];

export default async function EmployeeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sekme?: string }>;
}) {
  const { sekme: rawTab } = await searchParams;
  const sekme: TabId = (TAB_IDS as readonly string[]).includes(rawTab ?? "") ? (rawTab as TabId) : "ozluk";
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const { id } = await params;
  const scope = demoFilter(session);

  const employee = await prisma.employee.findFirst({
    where: { id, isDemo: scope.isDemo, deletedAt: null },
    include: {
      leaves: { orderBy: { createdAt: "desc" } },
      salaries: { orderBy: { createdAt: "desc" } },
      advances: { orderBy: { createdAt: "desc" } },
      overtimes: { orderBy: { createdAt: "desc" } },
      documents: { orderBy: [{ category: "asc" }, { slot: "asc" }] },
    },
  });

  if (!employee) return notFound();

  const canDelete = session.role === "ADMIN";
  const TABS: { id: TabId; label: string; count: number }[] = [
    { id: "ozluk", label: "Özlük dosyası", count: employee.documents.length },
    { id: "izin", label: "İzin & mesai", count: employee.leaves.length + employee.overtimes.length },
    { id: "maas", label: "Maaş & avans", count: employee.salaries.length + employee.advances.length },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      <Link
        href="/modul/personel"
        className={`mb-4 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}
      >
        <ArrowLeft className="h-4 w-4" />
        Personel Listesine Dön
      </Link>

      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>{employee.fullName}</h1>
            <p className={`text-sm ${ERP_MUTED}`}>
              {employee.title ?? "Unvan yok"} · {employee.code}
            </p>
            {(employee.phone || employee.email || employee.tcNo) && (
              <p className={`mt-1 text-xs ${ERP_MUTED}`}>
                {[employee.phone, employee.email, employee.tcNo ? `TC: ${maskTcNo(employee.tcNo)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <p className={`mt-1.5 text-xs ${ERP_MUTED}`}>
              Ekleyen: {employee.createdByName || "—"}
              {employee.createdAt && (
                <> · {new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(employee.createdAt)}</>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <EmployeeCrudBar
            employee={{
              id: employee.id,
              fullName: employee.fullName,
              title: employee.title,
              phone: employee.phone,
              email: employee.email,
              tcNo: employee.tcNo,
              address: employee.address,
              startDate: toDateInput(employee.startDate),
              notes: employee.notes,
              active: employee.active,
              canDelete,
            }}
          />
        </div>
      </header>

      <nav className="mb-6 flex flex-wrap gap-1 border-b border-[var(--color-panel-border)]" aria-label="Personel sekmeleri">
        {TABS.map((t) => {
          const on = t.id === sekme;
          return (
            <Link
              key={t.id}
              href={`/modul/personel/${employee.id}?sekme=${t.id}`}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                on
                  ? "border-sky-600 text-slate-900 dark:border-sky-400 dark:text-[var(--color-heading)]"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-[var(--color-text-muted)] dark:hover:text-zinc-200"
              }`}
            >
              {t.label}
              {t.count > 0 && <span className="ml-1.5 text-xs tabular-nums opacity-70">{t.count}</span>}
            </Link>
          );
        })}
      </nav>

      {sekme === "ozluk" && (
        <EmployeeDocumentsPanel
          employeeId={employee.id}
          legacyResumeUrl={employee.resumeUrl}
          canDelete={canDelete}
          documents={employee.documents.map((d) => ({
            id: d.id,
            category: d.category,
            slot: d.slot,
            label: d.label,
            fileName: d.fileName,
            fileUrl: d.fileUrl,
            uploadedBy: d.uploadedBy,
            createdAt: d.createdAt.toISOString(),
          }))}
        />
      )}

      {sekme === "izin" && (
        <div className="space-y-4">
          <HRActions employeeId={employee.id} only={["leave", "overtime"]} />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className={ERP_CARD_PAD}>
              <h3 className={`mb-4 flex items-center gap-2 font-semibold ${ERP_HEADING}`}>
                <Calendar className="h-4 w-4 text-sky-500" />
                İzin Geçmişi
              </h3>
              <div className="space-y-3">
                {employee.leaves.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-[var(--color-panel-border)]"
                  >
                    <div>
                      <p className={`font-medium ${ERP_HEADING}`}>
                        {fmtDate(l.startDate)} - {fmtDate(l.endDate)}
                      </p>
                      <p className={`text-xs ${ERP_MUTED}`}>{l.reason || "Belirtilmedi"}</p>
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600 dark:bg-[var(--color-input)] dark:text-[var(--color-text-muted)]">
                      {l.status}
                    </span>
                  </div>
                ))}
                {employee.leaves.length === 0 && <p className={`text-xs ${ERP_MUTED}`}>İzin kaydı yok.</p>}
              </div>
            </div>
            <div className={ERP_CARD_PAD}>
              <h3 className={`mb-4 flex items-center gap-2 font-semibold ${ERP_HEADING}`}>
                <Clock className="h-4 w-4 text-amber-500" />
                Puantaj ve Mesailer
              </h3>
              <div className="space-y-3">
                {employee.overtimes.map(
                  (m: { id: string; date: Date; reason: string | null; regularHours: number; hours: number }) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-[var(--color-panel-border)]"
                    >
                      <div>
                        <p className={`font-medium ${ERP_HEADING}`}>{fmtDate(m.date)}</p>
                        <p className={`text-xs ${ERP_MUTED}`}>{m.reason || "Açıklama yok"}</p>
                      </div>
                      <div className="text-right">
                        <span className={`block font-bold ${ERP_HEADING}`}>{m.regularHours} Saat (Normal)</span>
                        {m.hours > 0 && (
                          <span className="block font-bold text-amber-600 dark:text-amber-500">
                            +{m.hours} Saat (Mesai)
                          </span>
                        )}
                      </div>
                    </div>
                  ),
                )}
                {employee.overtimes.length === 0 && <p className={`text-xs ${ERP_MUTED}`}>Mesai kaydı yok.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {sekme === "maas" && (
        <div className="space-y-4">
          <HRActions employeeId={employee.id} only={["salary", "advance"]} />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className={ERP_CARD_PAD}>
              <h3 className={`mb-4 flex items-center gap-2 font-semibold ${ERP_HEADING}`}>
                <CreditCard className="h-4 w-4 text-emerald-500" />
                Maaş Bordroları
              </h3>
              <div className="space-y-3">
                {employee.salaries.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-[var(--color-panel-border)]"
                  >
                    <div>
                      <p className={`font-medium ${ERP_HEADING}`}>{s.period}</p>
                      <p className={`text-xs ${ERP_MUTED}`}>{s.status}</p>
                    </div>
                    <span className={`font-bold ${ERP_HEADING}`}>{fmtMoney(s.amount, s.currency)}</span>
                  </div>
                ))}
                {employee.salaries.length === 0 && <p className={`text-xs ${ERP_MUTED}`}>Maaş kaydı yok.</p>}
              </div>
            </div>
            <div className={ERP_CARD_PAD}>
              <h3 className={`mb-4 flex items-center gap-2 font-semibold ${ERP_HEADING}`}>
                <Receipt className="h-4 w-4 text-rose-500" />
                Avanslar
              </h3>
              <div className="space-y-3">
                {employee.advances.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-[var(--color-panel-border)]"
                  >
                    <div>
                      <p className={`font-medium ${ERP_HEADING}`}>{fmtDate(a.date)}</p>
                      <p className={`text-xs ${ERP_MUTED}`}>{a.reason || "Neden yok"}</p>
                    </div>
                    <span className={`font-bold ${ERP_HEADING}`}>{fmtMoney(a.amount, a.currency)}</span>
                  </div>
                ))}
                {employee.advances.length === 0 && <p className={`text-xs ${ERP_MUTED}`}>Avans kaydı yok.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
