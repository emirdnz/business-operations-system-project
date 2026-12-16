import Link from "next/link";
import { ArrowLeft, Plus, Wrench, Cpu, AlertTriangle, Clock, Banknote } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sharedScope } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { maintenanceType } from "@/lib/constants";
import NewMaintenanceForm from "./NewMaintenanceForm";
import MachineStatusSelect from "./MachineStatusSelect";
import ImportMachineModal from "./ImportMachineModal";
import MachineHistoryModal from "./MachineHistoryModal";
import { moneyNum } from "@/lib/money";
import { ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";
import DeleteMaintenanceButton from "./DeleteMaintenanceButton";
import { isMachineDown, isMachineRunning } from "@/lib/machine-status";
import { bakimPeriyoduEtiketi, sonrakiBakim } from "@/lib/makine-demirbas";
import { canEdit, hasRole, PRODUCTION_ROLES } from "@/lib/role-flags";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}
function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export default async function MakineBakimPage() {
  const session = await getSession();
  const shared = sharedScope(session);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [machines, records, monthAgg, fixtures] = await Promise.all([
    prisma.machine.findMany({
      where: shared,
      orderBy: { code: "asc" },
      include: {
        maintenance: { where: { deletedAt: null }, orderBy: { date: "desc" }, take: 20 },
        _count: { select: { maintenance: { where: { deletedAt: null } } } },
      },
    }) as Promise<any[]>,
    prisma.maintenanceRecord.findMany({
      where: { ...shared, deletedAt: null },
      orderBy: { date: "desc" },
      take: 5,
      include: { machine: { select: { name: true, model: true, code: true } } },
    }),
    prisma.maintenanceRecord.aggregate({
      where: { date: { gte: startOfMonth }, ...shared, deletedAt: null },
      _sum: { downtimeHours: true, cost: true },
    }),
    prisma.fixture.findMany({
      where: {
        ...shared,
        deletedAt: null,
        status: { notIn: ["HURDA", "SATILDI"] },
        OR: [{ category: "MAKINE" }, { category: "Makine" }, { category: "MAKİNE" }, { category: "Makina" }],
      },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true, brandModel: true },
    }),
  ]);

  const total = machines.length;
  const calisiyor = machines.filter((m) => isMachineRunning(m.status)).length;
  const sorunlu = machines.filter((m) => isMachineDown(m.status)).length;
  const parktakiler = new Set(machines.map((m) => m.code));
  const eksikler = fixtures.filter((f) => !parktakiler.has(f.code));
  const makineEkler = canEdit(session?.role ?? "", "demirbas");
  const downtime = monthAgg._sum.downtimeHours ?? 0;
  const maintCost = moneyNum(monthAgg._sum.cost);

  const machineOpts = machines.map((m) => ({ id: m.id, label: `${m.code} · ${m.name} ${m.model}`.trim() }));

  const cards = [
    { label: "Toplam Makine", value: String(total), icon: Cpu, color: "from-slate-500 to-slate-700" },
    { label: "Çalışıyor", value: String(calisiyor), icon: Cpu, color: "from-emerald-500 to-green-600" },
    { label: "Arızalı / Bakımda", value: String(sorunlu), icon: AlertTriangle, color: "from-rose-500 to-red-600" },
    { label: "Bu Ay Duruş", value: `${downtime} sa`, icon: Clock, color: "from-amber-500 to-orange-600" },
  ];

  return (
    <div className={ERP_PAGE}>
      <Link href="/" className={`mb-6 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}>
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 text-zinc-100 shadow-sm dark:shadow-none">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Makine Parkı & Bakım</h1>
            <p className={`text-sm ${ERP_MUTED}`}>{total} makine · bu ay {fmtTRY(maintCost)} bakım maliyeti</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {hasRole(session?.role, PRODUCTION_ROLES) && eksikler.length > 0 && <ImportMachineModal fixtures={eksikler} />}
          {makineEkler && (
            <Link
              href="/modul/demirbas?yeni=makine"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <Plus className="h-4 w-4" />
              Makine Ekle
            </Link>
          )}
          <NewMaintenanceForm machines={machineOpts} />
        </div>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={ERP_CARD_PAD}>
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100 shadow-sm dark:shadow-none`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className={`text-2xl font-bold ${ERP_HEADING}`}>{c.value}</p>
              <p className={`text-sm font-medium ${ERP_MUTED}`}>{c.label}</p>
            </div>
          );
        })}
      </section>

      <div className="space-y-8">
        <div>
          <h2 className={`mb-4 text-lg font-bold ${ERP_HEADING}`}>Makine Parkı</h2>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Kod / Kategori</th>
                  <th>Makine</th>
                  <th>Bakım Takvimi</th>
                  <th className="text-right">Durum</th>
                  <th className="text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {machines.map((rawM: any) => {
                  const simdi = new Date();
                  const lastMaint = rawM.maintenance.find((k: { date: Date }) => k.date <= simdi);
                  const plan = rawM.maintenance.filter((k: { date: Date }) => k.date > simdi).at(-1);
                  const siradaki: Date | null = plan?.date ?? (lastMaint ? sonrakiBakim(lastMaint.date, rawM.maintenancePeriod) : null);
                  return (
                    <tr key={rawM.id}>
                      <td>
                        <div className={`font-mono text-xs font-semibold ${ERP_HEADING}`}>{rawM.code}</div>
                        <div className={`mt-0.5 text-[11px] ${ERP_MUTED}`}>{rawM.category}</div>
                      </td>
                      <td>
                        <p className={`font-semibold ${ERP_HEADING}`}>{rawM.name}</p>
                        <p className={`text-xs ${ERP_MUTED}`}>{rawM.brand} {rawM.model}</p>
                      </td>
                      <td>
                        <div className="text-sm font-medium flex flex-col items-start gap-0.5">
                          {lastMaint || plan ? (
                            <>
                              {lastMaint && <span>Son: {fmtDate(lastMaint.date)}</span>}
                              {siradaki && <span className="text-sky-600 dark:text-sky-400">Sıradaki: {fmtDate(siradaki)}</span>}
                            </>
                          ) : (
                            <span>Kayıt Yok</span>
                          )}
                        </div>
                        <div className={`mt-1 text-[11px] ${ERP_MUTED}`}>
                          Periyot: {bakimPeriyoduEtiketi(rawM.maintenancePeriod)} ({rawM._count.maintenance} Kayıt)
                        </div>
                      </td>
                      <td className="text-right">
                        <MachineStatusSelect id={rawM.id} value={rawM.status} />
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <MachineHistoryModal machine={{ id: rawM.id, name: rawM.name }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {machines.length === 0 && (
                  <tr>
                    <td colSpan={5} className={`py-12 text-center ${ERP_MUTED}`}>
                      Kayıtlı makine yok.
                      {makineEkler && (
                        <>
                          {" "}
                          <Link href="/modul/demirbas?yeni=makine" className="font-medium text-sky-600 underline-offset-2 hover:underline dark:text-sky-400">
                            İlk makineyi ekleyin
                          </Link>
                          ; üretimde hemen seçilebilir.
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className={`mb-4 text-lg font-bold ${ERP_HEADING}`}>Son Eklenen 5 Bakım / Arıza Kaydı</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {records.map((r) => {
              const t = maintenanceType(r.type);
              const d = new Date(r.date);
              const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'short' }).format(d);
              
              return (
                <div key={r.id} className={ERP_CARD_PAD}>
                  <div className="flex items-start gap-4">
                    <div className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-slate-100/80 px-3 py-2 text-center ring-1 ring-slate-200/50 dark:bg-slate-800/80 dark:ring-slate-700/50">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">{monthName}</span>
                      <span className={`text-xl font-black ${ERP_HEADING} leading-none my-0.5`}>{d.getDate()}</span>
                      <span className="text-[10px] font-semibold text-slate-400">{d.getFullYear()}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="truncate">
                          <h3 className={`text-sm font-bold truncate ${ERP_HEADING}`}>{r.machine.name}</h3>
                          <p className={`text-xs font-medium truncate ${ERP_MUTED}`}>{r.machine.code}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge className={t.badge}>{t.label}</Badge>
                          <DeleteMaintenanceButton id={r.id} />
                        </div>
                      </div>
                      {r.description && <p className={`mt-2 text-sm leading-relaxed ${ERP_MUTED} line-clamp-2`}>{r.description}</p>}
                    </div>
                  </div>

                  <div className={`mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] font-semibold ${ERP_MUTED}`}>
                    {r.downtimeHours > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-1 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400">
                        <Clock className="h-3 w-3" />{r.downtimeHours} sa duruş
                      </span>
                    )}
                    {moneyNum(r.cost) > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                        <Banknote className="h-3 w-3" />{fmtTRY(moneyNum(r.cost))}
                      </span>
                    )}
                    {r.technician && <span className="inline-flex items-center px-1">Teknisyen: {r.technician}</span>}
                  </div>
                  {r.partsReplaced && (
                    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200/50 dark:bg-slate-800/50 dark:text-slate-400 dark:ring-slate-700/50">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Değişen Parça:</span> {r.partsReplaced}
                    </div>
                  )}
                </div>
              );
            })}
            {records.length === 0 && (
              <p className={`erp-inset rounded-2xl border-dashed p-8 text-center text-sm ${ERP_MUTED}`}>
                Henüz bakım/arıza kaydı yok.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
