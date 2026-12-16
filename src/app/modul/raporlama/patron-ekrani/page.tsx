import Link from "next/link";
import {
  ArrowLeft,
  Briefcase,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CalendarClock,
  Wallet,
} from "lucide-react";
import { requirePageAccess } from "@/lib/auth";
import { fmtMoney } from "@/lib/money";
import { fmtMultiCurrency } from "@/lib/format";
import { orderStatus } from "@/lib/constants";
import { ERP_CARD, ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";
import {
  getAgingReport,
  getOrdersProfitabilityReport,
  type AgingBucket,
  type AgingSide,
} from "../patron-actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Patron Ekranı",
};

function marginBadge(marginPct: number) {
  if (marginPct < 15) {
    return {
      className: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
      label: "Düşük",
    };
  }
  if (marginPct >= 25) {
    return {
      className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
      label: "İyi",
    };
  }
  return {
    className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400",
    label: "Orta",
  };
}

function AgingBucketCard({
  bucket,
  tone,
}: {
  bucket: AgingBucket;
  tone: "receivable" | "payable";
}) {
  const accent =
    bucket.key === "overdue"
      ? "border-rose-300/80 dark:border-rose-500/40"
      : tone === "receivable"
        ? "border-emerald-200/80 dark:border-emerald-500/30"
        : "border-amber-200/80 dark:border-amber-500/30";

  return (
    <div className={`${ERP_CARD} rounded-xl border p-4 ${accent}`}>
      <p className={`text-xs font-medium uppercase tracking-wide ${ERP_MUTED}`}>{bucket.label}</p>
      <p className={`mt-2 text-xl font-semibold tabular-nums ${ERP_HEADING}`}>
        {fmtMoney(bucket.amount)}
      </p>
      <p className={`mt-1 text-sm ${ERP_MUTED}`}>{bucket.count} kayıt</p>
    </div>
  );
}

function AgingSection({
  side,
  tone,
  icon: Icon,
}: {
  side: AgingSide;
  tone: "receivable" | "payable";
  icon: typeof TrendingUp;
}) {
  const iconWrap =
    tone === "receivable"
      ? "from-emerald-500 to-teal-600"
      : "from-amber-500 to-orange-600";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${iconWrap} text-white`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h2 className={`text-lg font-semibold ${ERP_HEADING}`}>{side.label}</h2>
            <p className={`text-sm ${ERP_MUTED}`}>
              Toplam {fmtMoney(side.totalAmount)} · {side.totalCount} açık kayıt
            </p>
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {side.buckets.map((b) => (
          <AgingBucketCard key={b.key} bucket={b} tone={tone} />
        ))}
      </div>
    </section>
  );
}

export default async function PatronEkraniPage() {
  await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);

  const [aging, profitability] = await Promise.all([
    getAgingReport(),
    getOrdersProfitabilityReport(),
  ]);

  const asOfLabel = new Date(aging.asOf).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className={ERP_PAGE}>
      <Link
        href="/modul/raporlama"
        className={`mb-6 inline-flex items-center gap-1.5 text-sm hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}
      >
        <ArrowLeft className="h-4 w-4" /> Raporlar
      </Link>

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-zinc-100 dark:from-slate-600 dark:to-slate-800">
            <Briefcase className="h-6 w-6" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${ERP_HEADING}`}>Patron Ekranı</h1>
            <p className={`text-sm ${ERP_MUTED}`}>
              Yönetim muhasebesi · Nakit vade &amp; sipariş kârlılığı · {asOfLabel}
            </p>
          </div>
        </div>
      </header>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className={`${ERP_CARD} rounded-2xl p-5`}>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <TrendingUp className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Toplam Alacak</span>
          </div>
          <p className={`mt-2 text-2xl font-bold tabular-nums ${ERP_HEADING}`}>
            {fmtMoney(aging.receivables.totalAmount)}
          </p>
          {Object.keys(aging.receivables.foreign).length > 0 && (
            <p className={`mt-1 text-xs font-medium ${ERP_MUTED}`}>+ {fmtMultiCurrency(aging.receivables.foreign)}</p>
          )}
        </div>
        <div className={`${ERP_CARD} rounded-2xl p-5`}>
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <TrendingDown className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Toplam Borç</span>
          </div>
          <p className={`mt-2 text-2xl font-bold tabular-nums ${ERP_HEADING}`}>
            {fmtMoney(aging.payables.totalAmount)}
          </p>
          {Object.keys(aging.payables.foreign).length > 0 && (
            <p className={`mt-1 text-xs font-medium ${ERP_MUTED}`}>+ {fmtMultiCurrency(aging.payables.foreign)}</p>
          )}
        </div>
        <div className={`${ERP_CARD} rounded-2xl p-5`}>
          <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
            <Wallet className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Net Pozisyon</span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              aging.netExposure >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {fmtMoney(aging.netExposure)}
          </p>
          <p className={`mt-1 text-xs ${ERP_MUTED}`}>Alacak − Borç (açık vadeler)</p>
        </div>
      </div>

      <div className="mb-10 space-y-8">
        <div className="flex items-center gap-2">
          <CalendarClock className={`h-5 w-5 ${ERP_MUTED}`} />
          <h2 className={`text-xl font-semibold ${ERP_HEADING}`}>Nakit Akışı / Vade Yaşlandırma</h2>
        </div>
        <AgingSection side={aging.receivables} tone="receivable" icon={TrendingUp} />
        <AgingSection side={aging.payables} tone="payable" icon={TrendingDown} />
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className={`text-xl font-semibold ${ERP_HEADING}`}>Sipariş Bazlı Net Kâr</h2>
            <p className={`text-sm ${ERP_MUTED}`}>
              Gelir − (hammadde çıkışları + bağlı alış/fason faturaları) · yüksek kârdan düşüğe
            </p>
          </div>
          <div className={`${ERP_CARD} rounded-xl px-4 py-2 text-sm`}>
            <span className={ERP_MUTED}>Toplam net kâr · </span>
            <span
              className={`font-semibold tabular-nums ${
                profitability.totals.netProfit >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {fmtMoney(profitability.totals.netProfit)}
            </span>
            <span className={`ml-2 ${ERP_MUTED}`}>
              (ort. %{profitability.totals.avgMarginPct.toFixed(1)})
            </span>
          </div>
        </div>

        {profitability.rows.length === 0 ? (
          <div className={`${ERP_CARD} rounded-2xl p-8 text-center`}>
            <AlertTriangle className={`mx-auto mb-2 h-8 w-8 ${ERP_MUTED}`} />
            <p className={ERP_MUTED}>
              Üretimde / tamamlanmış / teslim edilmiş sipariş bulunamadı.
            </p>
          </div>
        ) : (
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th className="text-left">Sipariş</th>
                  <th className="text-left">Müşteri</th>
                  <th className="text-left">Durum</th>
                  <th className="text-right">Gelir</th>
                  <th className="text-right">Hammadde</th>
                  <th className="text-right">Dış/Fason</th>
                  <th className="text-right">Net Kâr</th>
                  <th className="text-right">Marj</th>
                </tr>
              </thead>
              <tbody>
                {profitability.rows.map((row) => {
                  const badge = marginBadge(row.marginPct);
                  const st = orderStatus(row.status);
                  return (
                    <tr key={row.orderId}>
                      <td>
                        <Link
                          href={`/modul/siparis?q=${encodeURIComponent(row.orderNo)}`}
                          className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                        >
                          {row.orderNo}
                        </Link>
                      </td>
                      <td className={ERP_MUTED}>{row.customerName ?? "—"}</td>
                      <td>
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${st.badge}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="text-right tabular-nums">{fmtMoney(row.revenue, row.currency)}</td>
                      <td className="text-right tabular-nums">{fmtMoney(row.materialCost, row.currency)}</td>
                      <td className="text-right tabular-nums">{fmtMoney(row.externalCost, row.currency)}</td>
                      <td
                        className={`text-right font-semibold tabular-nums ${
                          row.netProfit >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {fmtMoney(row.netProfit, row.currency)}
                      </td>
                      <td className="text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${badge.className}`}
                        >
                          %{row.marginPct.toFixed(1)}
                          <span className="font-normal opacity-80">{badge.label}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className={`text-xs ${ERP_MUTED}`}>
          Marj &lt;%15 kırmızı · %15–25 amber · ≥%25 yeşil. Hammadde maliyeti siparişe bağlı CIKIS
          stok hareketlerinden; dış gider siparişe etiketli ALIŞ / FASON faturalarından hesaplanır.
        </p>
      </section>
    </div>
  );
}
