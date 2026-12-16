import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { moneyNum } from "@/lib/money";
import { Fixture } from "@prisma/client";
import {
  ArrowLeft,
  Package,
  PiggyBank,
  Monitor,
  Activity,
  Calendar,
  User,
  Fingerprint,
} from "lucide-react";
import { FixtureControls, FixtureTabs, EditFixtureButton } from "./FixtureForm";
import FixtureExportButton from "./FixtureExportButton";
import { getCompanySettings } from "@/lib/settings-service";
import { ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function formatTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
  }).format(n);
}

function getCategoryLabel(cat: string) {
  switch (cat) {
    case "BILISIM":
      return "Bilişim";
    case "YAZILIM":
      return "Yazılım";
    case "ARAC":
      return "Araç";
    case "OLCUM":
      return "Ölçüm";
    case "MOBILYA":
      return "Mobilya";
    case "MAKINE":
      return "Makine";
    case "KALITE_KONTROL":
      return "Kalite Kontrol";
    default:
      return "Diğer";
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case "AKTIF":
      return {
        label: "Aktif",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/50",
      };
    case "ARIZALI":
      return {
        label: "Arızalı",
        cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/50",
      };
    case "HURDA":
      return {
        label: "Hurda",
        cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50",
      };
    case "SATILDI":
      return {
        label: "Satıldı",
        cls: "bg-slate-50 text-slate-700 border-slate-200 dark:bg-[var(--color-input)] dark:text-[var(--color-text-muted)] dark:border-[var(--color-panel-border)]",
      };
    default:
      return {
        label: status,
        cls: "bg-slate-50 text-slate-700 border-slate-200 dark:bg-[var(--color-input)] dark:text-[var(--color-text-muted)] dark:border-[var(--color-panel-border)]",
      };
  }
}

export default async function DemirbasPage({ searchParams }: { searchParams: Promise<{ yeni?: string }> }) {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE", "URETIM_SEFI"]);
  const scope = demoFilter(session);
  const yeniMakine = (await searchParams).yeni === "makine";

  const fixtures = await prisma.fixture.findMany({
    where: { isDemo: scope.isDemo, deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  const companySettings = await getCompanySettings(scope.isDemo);

  const exportData = (fixtures as Fixture[]).map((f) => ({
    code: f.code,
    name: f.name,
    category: getCategoryLabel(f.category),
    brandModel: f.brandModel || "",
    serialNo: f.serialNo || "",
    manufactureYear: f.manufactureYear || "",
    location: f.location || "",
    responsible: f.responsible || "",
    ownership: f.ownership || "",
    purchaseDate: new Date(f.purchaseDate).toISOString(),
    purchasePrice: moneyNum(f.purchasePrice),
    depreciationRate: f.depreciationRate ?? null,
    maintenancePeriod: f.maintenancePeriod || "",
    status: getStatusBadge(f.status).label,
  }));

  const totalCount = fixtures.length;
  const totalInvestment = (fixtures as Fixture[]).reduce((sum: number, f: Fixture) => sum + moneyNum(f.purchasePrice), 0);
  const itAssetsCount = (fixtures as Fixture[]).filter(
    (f: Fixture) => f.category === "BILISIM" || f.category === "YAZILIM"
  ).length;
  const activeCount = (fixtures as Fixture[]).filter((f: Fixture) => f.status === "AKTIF").length;

  const kpis = [
    { label: "Toplam Varlık Sayısı", value: String(totalCount), icon: Package, color: "from-sky-500 to-blue-600" },
    { label: "Toplam Yatırım Değeri", value: formatTRY(totalInvestment), icon: PiggyBank, color: "from-emerald-500 to-green-600" },
    { label: "BT & Yazılım Varlıkları", value: String(itAssetsCount), icon: Monitor, color: "from-sky-500 to-cyan-600" },
    { label: "Aktif Varlıklar", value: String(activeCount), icon: Activity, color: "from-amber-500 to-orange-600" },
  ];

  const listTab = (
    <div className={ERP_TABLE_WRAP}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5 dark:border-[var(--color-panel-border)]">
        <div>
          <h3 className={`text-sm font-bold ${ERP_HEADING}`}>Demirbaş Envanteri</h3>
          <p className={`text-xs ${ERP_MUTED}`}>Kayıtlı donanım, yazılım ve tesis ekipmanları listesi.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FixtureExportButton data={exportData} companySettings={companySettings} />
          <FixtureControls key={yeniMakine ? "makine" : "liste"} yeniMakine={yeniMakine} />
        </div>
      </div>

      <table className={ERP_TABLE}>
        <thead>
          <tr>
            <th>Varlık Kodu</th>
            <th>Ekipman Adı</th>
            <th>Marka/Model</th>
            <th>Kategori</th>
            <th>Yıl</th>
            <th>Lokasyon</th>
            <th>Edinim Tarihi</th>
            <th className="text-right">Maliyet (TRY)</th>
            <th>Durum</th>
            <th className="text-center">İşlem</th>
          </tr>
        </thead>
        <tbody>
          {(fixtures as Fixture[]).map((f: Fixture) => {
            const badge = getStatusBadge(f.status);
            return (
              <tr key={f.id}>
                <td className={`font-mono font-medium ${ERP_MUTED}`}>{f.code}</td>
                <td className={`font-semibold ${ERP_HEADING}`}>{f.name}</td>
                <td>{f.brandModel || "-"}</td>
                <td>{getCategoryLabel(f.category)}</td>
                <td>{f.manufactureYear || "-"}</td>
                <td>{f.location || "-"}</td>
                <td>{new Date(f.purchaseDate).toLocaleDateString("tr-TR")}</td>
                <td className="text-right font-medium">{formatTRY(moneyNum(f.purchasePrice))}</td>
                <td>
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </td>
                <td className="text-center">
                  <EditFixtureButton fixture={JSON.parse(JSON.stringify(f))} />
                </td>
              </tr>
            );
          })}
          {fixtures.length === 0 && (
            <tr>
              <td colSpan={10} className={`py-12 text-center ${ERP_MUTED}`}>
                Kayıtlı demirbaş bulunamadı. &quot;+ Yeni Ekle&quot; butonu ile ilk varlığı ekleyebilirsiniz.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const calendarTab = (
    <div className={ERP_TABLE_WRAP}>
      <div className="border-b border-slate-100 px-6 py-5 dark:border-[var(--color-panel-border)]">
        <h3 className={`text-sm font-bold ${ERP_HEADING}`}>2026 Envanter Sayım Takvimi</h3>
        <p className={`text-xs ${ERP_MUTED}`}>Yıllık planlı genel ve döngüsel envanter sayım listesi.</p>
      </div>

      <table className={ERP_TABLE}>
        <thead>
          <tr>
            <th>Dönem</th>
            <th>Kapsam ve Detay</th>
            <th>Sorumlular</th>
            <th>Sayım Yöntemi</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`font-semibold ${ERP_HEADING}`}>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-sky-500" /> Ocak 2026
              </span>
            </td>
            <td>
              <div className={`font-semibold ${ERP_HEADING}`}>Tam Sayım</div>
              <div className={`mt-0.5 ${ERP_MUTED}`}>Makine parkı, el aletleri ve mamul stokları genel sayımı</div>
            </td>
            <td className={ERP_MUTED}>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" /> Bakım Ekibi
              </span>
            </td>
            <td>
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-400">
                <Fingerprint className="h-3 w-3" /> Çift İmza Kontrol
              </span>
            </td>
          </tr>

          <tr>
            <td className={`font-semibold ${ERP_HEADING}`}>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-sky-500" /> Nisan 2026
              </span>
            </td>
            <td>
              <div className={`font-semibold ${ERP_HEADING}`}>Döngüsel Sayım (Cycle Count)</div>
              <div className={`mt-0.5 ${ERP_MUTED}`}>Hammadde ve sarf malzeme stokları</div>
            </td>
            <td className={ERP_MUTED}>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" /> Depo Sorumlusu
              </span>
            </td>
            <td>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400">
                Döngüsel (Cycle Count)
              </span>
            </td>
          </tr>

          <tr>
            <td className={`font-semibold ${ERP_HEADING}`}>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-sky-500" /> Temmuz 2026
              </span>
            </td>
            <td>
              <div className={`font-semibold ${ERP_HEADING}`}>Döngüsel Sayım (Cycle Count)</div>
              <div className={`mt-0.5 ${ERP_MUTED}`}>Mamul ve yarı mamul raf stokları</div>
            </td>
            <td className={ERP_MUTED}>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" /> Üretim Sorumlusu
              </span>
            </td>
            <td>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400">
                Döngüsel (Cycle Count)
              </span>
            </td>
          </tr>

          <tr>
            <td className={`font-semibold ${ERP_HEADING}`}>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-sky-500" /> Ekim 2026
              </span>
            </td>
            <td>
              <div className={`font-semibold ${ERP_HEADING}`}>Yıl Sonu Tam Sayımı</div>
              <div className={`mt-0.5 ${ERP_MUTED}`}>Mali yıl sonu hazırlığı kapsamında tesis geneli tüm varlıklar</div>
            </td>
            <td className={ERP_MUTED}>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" /> Tüm Ekip
              </span>
            </td>
            <td>
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-400">
                <Fingerprint className="h-3 w-3" /> Çift İmza Kontrol
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link
        href="/"
        className={`mb-6 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}
      >
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-8">
        <p className="text-sm font-medium text-sky-600 dark:text-[var(--color-text-muted)]">Yönetim & İK</p>
        <h1 className={`mt-1 text-2xl font-bold tracking-tight md:text-3xl ${ERP_HEADING}`}>
          Demirbaş, IT & Envanter Yönetimi
        </h1>
        <p className={`mt-1.5 text-sm ${ERP_MUTED}`}>
          Tesis genelindeki makine, donanım, lisanslar ve yıllık sayım planı takibi.
        </p>
      </header>

      <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className={ERP_CARD_PAD}>
              <div
                className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${k.color} text-zinc-100 opacity-85`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p className={`text-xl font-bold md:text-2xl ${ERP_HEADING}`}>{k.value}</p>
              <p className={`text-xs font-semibold ${ERP_MUTED}`}>{k.label}</p>
            </div>
          );
        })}
      </section>

      <section>
        <FixtureTabs listTab={listTab} calendarTab={calendarTab} />
      </section>
    </div>
  );
}
