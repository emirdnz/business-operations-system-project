import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, Banknote, TrendingUp, TrendingDown, Scale, AlertTriangle, Wallet, Landmark, ArrowUpRight, CheckCircle2, Trash2, CalendarClock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { Badge } from "@/components/Badge";
import { FieldHint } from "@/components/FormHint";
import { finDirection, finMethod } from "@/lib/constants";
import NewMovementForm from "./NewMovementForm";
import SettleButton from "./SettleButton";
import { deleteFinancialMovement } from "./actions";
import FinansTabs from "./FinansTabs";
import FinansKpiStrip from "./FinansKpiStrip";
import { fmtMoney, moneyNum } from "@/lib/money";
import { fmtMultiCurrency } from "@/lib/format";
import {
  computeCashBankSummary,
  foreignAmounts,
  CASH_MOVEMENT_WHERE,
} from "@/lib/finance-balance";
import { getCariSummary, getCariReconciliation } from "@/lib/cari-balance";
import { buildCariPartyList } from "@/lib/quote-party";
import { getVadeSummary } from "@/lib/vade-dashboard";
import { ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}
function fmtTRY(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export default async function FinansPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const searchParams = await props.searchParams;
  const tab = searchParams.tab ?? "genel";
  const { scope } = await requirePageAccess(["YONETIM", "ADMIN", "MUHASEBE"]);

  const [movements, customers, suppliers, incomeAgg, expenseAgg, bankAccounts] = await Promise.all([
    prisma.financialMovement.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { date: "desc" },
      take: 20,
      include: { customer: { select: { companyName: true } }, supplier: { select: { companyName: true } } },
    }),
    prisma.customer.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, code: true, companyName: true } }),
    prisma.supplier.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, code: true, companyName: true } }),
    prisma.financialMovement.aggregate({
      where: { isDemo: scope.isDemo, direction: "GELIR", currency: "TRY", deletedAt: null, ...CASH_MOVEMENT_WHERE },
      _sum: { amount: true },
    }),
    prisma.financialMovement.aggregate({
      where: { isDemo: scope.isDemo, direction: "GIDER", currency: "TRY", deletedAt: null, ...CASH_MOVEMENT_WHERE },
      _sum: { amount: true },
    }),
    prisma.companyBankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, bankName: true, branchName: true, currency: true, accountName: true },
    }),
  ]);

  const cariParties = buildCariPartyList(customers, suppliers);
  const income = moneyNum(incomeAgg._sum.amount);
  const expense = moneyNum(expenseAgg._sum.amount);
  const net = income - expense;
  const flowTotal = income + expense;
  const incomePct = flowTotal > 0 ? (income / flowTotal) * 100 : 50;

  return (
    <div className={ERP_PAGE}>
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-emerald-600 dark:text-[var(--color-text-muted)] dark:hover:text-emerald-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-8">
        <div className="relative overflow-hidden rounded-3xl erp-glass">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(14,165,233,0.12),transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(52,211,153,0.12),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(56,189,248,0.08),transparent_55%)]"
          />
          <div className="relative flex flex-col gap-6 p-6 md:flex-row md:items-end md:justify-between md:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25">
                <Banknote className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600/80 dark:text-emerald-400/80">
                  Nakit pozisyonu
                </p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)] md:text-4xl">
                  {fmtTRY(net)}
                </h1>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-[var(--color-text-muted)]">
                  Tahsilat − gider · banka, vade ve cari bakiyeler sekmelerde
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/modul/finans/hizli-fis" className="erp-btn-secondary text-xs">
                Hızlı Fiş
              </Link>
              <NewMovementForm parties={cariParties} bankAccounts={bankAccounts} />
            </div>
          </div>

          <div className="relative border-t border-[var(--color-panel-border)] px-6 py-4 md:px-8">
            <div className="mb-2 flex justify-between text-xs font-medium text-slate-500 dark:text-[var(--color-text-muted)]">
              <span className="text-emerald-600 dark:text-emerald-400">+{fmtTRY(income)}</span>
              <span className="text-rose-600 dark:text-rose-400">−{fmtTRY(expense)}</span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-[var(--color-inset)]">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-700"
                style={{ width: `${incomePct}%` }}
              />
              <div className="h-full flex-1 bg-gradient-to-r from-rose-400 to-rose-500" />
            </div>
          </div>
        </div>
      </header>

      <Suspense fallback={<div className="mb-6 h-10 w-full max-w-2xl animate-pulse rounded-xl bg-[var(--color-input)]" />}>
        <FinansTabs />
      </Suspense>

      {tab === "genel" && (
        <TabGenel movements={movements} income={income} expense={expense} net={net} />
      )}
      {tab === "banka" && (
        <TabBanka scope={scope} bankAccounts={bankAccounts} />
      )}
      {tab === "vade" && (
        <TabVade scope={scope} />
      )}
      {tab === "cari" && (
        <TabCari isDemo={scope.isDemo} />
      )}

    </div>
  );
}

function TabGenel({
  movements,
  income,
  expense,
  net,
}: {
  movements: any[];
  income: number;
  expense: number;
  net: number;
}) {
  const cards = [
    {
      label: "Toplam Tahsilat",
      value: fmtTRY(income),
      icon: <TrendingUp className="h-5 w-5" />,
      accent: "from-emerald-500 to-teal-600",
    },
    {
      label: "Toplam Ödeme/Gider",
      value: fmtTRY(expense),
      icon: <TrendingDown className="h-5 w-5" />,
      accent: "from-rose-500 to-red-600",
    },
    {
      label: "Net",
      value: fmtTRY(net),
      icon: <Scale className="h-5 w-5" />,
      accent: net >= 0 ? "from-sky-500 to-blue-600" : "from-amber-500 to-orange-600",
      hint: net >= 0 ? "Pozitif nakit" : "Negatif nakit",
    },
  ];

  return (
    <>
      <FinansKpiStrip items={cards} />

      <div>
        <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Son Hareketler</h2>
        <div className={ERP_TABLE_WRAP}>
          <table className={ERP_TABLE}>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Açıklama</th>
                <th>Yöntem</th>
                <th className="text-right">Tutar</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const sign = m.direction === "GELIR" ? "+" : "−";
                const met = finMethod(m.method);
                return (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap text-slate-500 dark:text-[var(--color-text-muted)]">{fmtDate(m.date)}</td>
                    <td>
                      <p className="text-slate-700 dark:text-[var(--color-text)]">{m.description ?? m.category ?? "—"}</p>
                      {m.customer && <p className="text-xs text-slate-400">{m.customer.companyName}</p>}
                      {m.supplier && <p className="text-xs text-slate-400">{m.supplier.companyName}</p>}
                    </td>
                    <td><Badge className={met.badge}>{met.label}</Badge></td>
                    <td className={`text-right font-semibold ${m.direction === "GELIR" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                      {sign}{m.currency === "TRY" ? fmtTRY(moneyNum(m.amount)) : fmtMoney(m.amount, m.currency)}
                    </td>
                  </tr>
                );
              })}
              {movements.length === 0 && (
                <tr>
                  <td colSpan={4} className="!py-10 text-center text-[var(--color-text-muted)]">Henüz hareket yok.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

async function TabBanka({ scope, bankAccounts }: { scope: any, bankAccounts: any[] }) {
  const allBankMovements = await prisma.financialMovement.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      ...CASH_MOVEMENT_WHERE,
    },
    orderBy: { date: "desc" },
    include: {
      bankAccount: { select: { bankName: true } }
    }
  });

  const summary = computeCashBankSummary(allBankMovements);
  const bankaBalances = summary.bankBalances;
  const undefinedBankBalance = summary.unassignedBankBalance;
  const bakiyeNakit = summary.cashBalance;
  const bakiyeBanka = summary.bankTotal;
  const bakiyeToplam = summary.grandTotal;

  const bankColors = [
    { bg: "from-violet-500 to-indigo-600", light: "bg-violet-50 dark:bg-violet-950/30", text: "text-violet-700 dark:text-violet-300", border: "border-violet-200 dark:border-violet-800/50", dot: "bg-violet-500" },
    { bg: "from-sky-500 to-cyan-600", light: "bg-sky-50 dark:bg-sky-950/30", text: "text-sky-700 dark:text-sky-300", border: "border-sky-200 dark:border-sky-800/50", dot: "bg-sky-500" },
    { bg: "from-rose-500 to-pink-600", light: "bg-rose-50 dark:bg-rose-950/30", text: "text-rose-700 dark:text-rose-300", border: "border-rose-200 dark:border-rose-800/50", dot: "bg-rose-500" },
    { bg: "from-emerald-500 to-teal-600", light: "bg-emerald-50 dark:bg-emerald-950/30", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-800/50", dot: "bg-emerald-500" },
    { bg: "from-amber-500 to-orange-600", light: "bg-amber-50 dark:bg-amber-950/30", text: "text-amber-700 dark:text-amber-300", border: "border-amber-200 dark:border-amber-800/50", dot: "bg-amber-500" },
  ];

  const dovizSatiri = (key: "total" | "bank" | "cash") => {
    const d = foreignAmounts(summary.foreign, key);
    return Object.keys(d).length > 0 ? `+ ${fmtMultiCurrency(d)}` : undefined;
  };
  const cards: { label: string; value: string; extra?: string; icon: React.ReactNode; color: string }[] = [
    { label: "Toplam Bakiye", value: fmtTRY(bakiyeToplam), extra: dovizSatiri("total"), icon: <Wallet className="h-5 w-5" />, color: "from-sky-500 to-blue-600" },
    { label: "Toplam Banka", value: fmtTRY(bakiyeBanka), extra: dovizSatiri("bank"), icon: <Landmark className="h-5 w-5" />, color: "from-emerald-500 to-green-600" },
    { label: "Merkez Kasa (Nakit)", value: fmtTRY(bakiyeNakit), extra: dovizSatiri("cash"), icon: <Wallet className="h-5 w-5" />, color: "from-amber-500 to-orange-600" },
    { label: "Hareket Sayısı", value: `${allBankMovements.length} İşlem`, icon: <ArrowUpRight className="h-5 w-5" />, color: "from-violet-500 to-purple-600" },
  ];

  return (
    <>
      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="erp-card rounded-2xl p-5">
            <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}>
              {c.icon}
            </div>
            <p className="text-xl font-bold text-slate-900 dark:text-[var(--color-heading)]">{c.value}</p>
            {c.extra && <p className="text-xs font-medium tabular-nums text-slate-500">{c.extra}</p>}
            <p className="text-sm text-slate-500">{c.label}</p>
          </div>
        ))}
      </section>

      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800 dark:text-[var(--color-heading)]">Banka Hesapları</h2>
          <span className="text-xs text-slate-400 font-medium">{bankAccounts.length} hesap aktif</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {bankAccounts.map((acc, i) => {
            const pal = bankColors[i % bankColors.length];
            const bal = bankaBalances.get(acc.id) || 0;
            const isNeg = bal < 0;
            const shortName = acc.accountName || acc.bankName;
            return (
              <div
                key={acc.id}
                className={`relative overflow-hidden rounded-2xl border ${pal.border} ${pal.light} p-4 transition hover:shadow-sm dark:shadow-none hover:-translate-y-0.5`}
                style={{ transition: "transform 0.18s, box-shadow 0.18s" }}
              >
                <div className={`absolute -right-4 -top-4 h-20 w-20 rounded-full bg-gradient-to-br ${pal.bg} opacity-10`} />
                <div className={`absolute -right-2 -bottom-6 h-16 w-16 rounded-full bg-gradient-to-br ${pal.bg} opacity-10`} />

                <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${pal.bg} text-white shadow-sm mb-3`}>
                  <Landmark className="h-4 w-4" />
                </div>

                <p className={`text-xs font-bold ${pal.text} leading-tight line-clamp-2 mb-1`} title={acc.bankName}>
                  {shortName}
                </p>
                {acc.branchName && (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mb-3">{acc.branchName}</p>
                )}

                <div className="mt-auto">
                  <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Bakiye</p>
                  <p className={`font-mono text-base font-black ${isNeg ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-100"}`}>
                    {acc.currency && acc.currency !== "TRY" ? fmtMoney(bal, acc.currency) : fmtTRY(bal)}
                  </p>
                </div>

                <div className={`absolute top-3 right-3 h-2 w-2 rounded-full ${pal.dot}`} />
              </div>
            );
          })}

          <div
            className="relative overflow-hidden rounded-2xl border border-teal-200 dark:border-teal-800/50 bg-teal-50 dark:bg-teal-950/30 p-4 transition hover:shadow-sm dark:shadow-none hover:-translate-y-0.5"
            style={{ transition: "transform 0.18s, box-shadow 0.18s" }}
          >
            <div className="absolute -right-4 -top-4 h-20 w-20 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 opacity-10" />
            <div className="absolute -right-2 -bottom-6 h-16 w-16 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 opacity-10" />

            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-sm mb-3">
              <Wallet className="h-4 w-4" />
            </div>

            <p className="text-xs font-bold text-teal-700 dark:text-teal-300 leading-tight mb-1">Merkez Kasa</p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mb-3">Nakit İşlemleri</p>

            <div className="mt-auto">
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Bakiye</p>
              <p className={`font-mono text-base font-black ${bakiyeNakit < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-100"}`}>
                {fmtTRY(bakiyeNakit)}
              </p>
              {dovizSatiri("cash") && (
                <p className="text-[11px] font-medium tabular-nums text-slate-500">{dovizSatiri("cash")}</p>
              )}
            </div>
            <div className="absolute top-3 right-3 h-2 w-2 rounded-full bg-teal-500" />
          </div>

          {Math.abs(undefinedBankBalance) > 0.01 && (
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/30 p-4">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-400 to-slate-600 text-white shadow-sm mb-3">
                <Landmark className="h-4 w-4" />
              </div>
              <p className="text-xs font-bold text-slate-600 dark:text-slate-400 leading-tight mb-1">Diğer</p>
              <p className="text-[10px] text-slate-400 mb-3">Tanımsız</p>
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Bakiye</p>
                <p className={`font-mono text-base font-black ${undefinedBankBalance < 0 ? "text-rose-600" : "text-slate-800 dark:text-slate-100"}`}>
                  {fmtTRY(undefinedBankBalance)}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-1 mb-8">
        <div>

        <div className="lg:col-span-2 erp-card rounded-2xl p-5">
          <h2 className="text-sm font-bold text-slate-800 dark:text-[var(--color-heading)] mb-4">Nakit ve Banka İşlemleri</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-slate-100 dark:border-[var(--color-panel-border)] pb-2 uppercase tracking-wider">
                  <th className="whitespace-nowrap pb-3 px-2">Tarih</th>
                  <th className="whitespace-nowrap pb-3 px-2">İşlem / Kategori</th>
                  <th className="whitespace-nowrap pb-3 px-2">Hesap</th>
                  <th className="whitespace-nowrap pb-3 px-2 text-right">Tutar</th>
                  <th className="whitespace-nowrap pb-3 px-2 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {allBankMovements.map((t) => {
                  const isGelir = t.direction === "GELIR";
                  const amountNum = moneyNum(t.amount);
                  const sign = isGelir ? "+" : "-";
                  const colorCls = isGelir ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
                  
                  return (
                    <tr key={t.id} className="border-b border-slate-100 last:border-0 dark:border-[var(--color-panel-border)] hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/30 transition">
                      <td className="whitespace-nowrap py-3 px-2 text-slate-400 font-mono">{fmtDate(t.date)}</td>
                      <td className="whitespace-nowrap py-3 px-2">
                        <p className="font-semibold text-slate-800 dark:text-[var(--color-heading)]">{t.description}</p>
                        <p className="text-[10px] text-slate-400">{t.category}</p>
                      </td>
                      <td className="whitespace-nowrap py-3 px-2 text-slate-600 dark:text-slate-400 font-medium">
                        <p>{t.bankAccount?.bankName ?? (t.method === "NAKIT" ? "Merkez Kasa" : t.method === "KART" ? "Kart (hesap seçilmemiş)" : t.method === "BANKA" ? "Banka (hesap seçilmemiş)" : "Merkez Kasa")}</p>
                        {["CEK", "SENET", "VADELI"].includes(t.method) && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400">{finMethod(t.method).label} · tahsil edildi</p>
                        )}
                      </td>
                      <td className={`py-3 px-2 text-right font-bold font-mono ${colorCls}`}>
                        {sign}{fmtMoney(amountNum, t.currency || "TRY")}
                      </td>
                      <td className="whitespace-nowrap py-3 px-2 text-right">
                        {t.invoicePaymentId && t.invoiceId ? (
                          <Link
                            href={`/modul/fatura/${t.invoiceId}`}
                            className="inline-flex rounded p-1 text-slate-300 hover:bg-sky-50 hover:text-sky-600 dark:text-slate-600 dark:hover:bg-sky-950/30 dark:hover:text-sky-400 transition"
                            title="Fatura ödemesi — faturadan düzenlenir"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <form action={deleteFinancialMovement.bind(null, t.id) as any}>
                            <button
                              type="submit"
                              className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500 dark:text-slate-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 transition"
                              title="İşlemi Sil (Sadece Admin)"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {allBankMovements.length === 0 && (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-400">Henüz hareket bulunmuyor.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>
    </>
  );
}

async function TabVade({ scope }: { scope: { isDemo: boolean } }) {
  const summary = await getVadeSummary(scope.isDemo);
  const { items, overdueCount, overdueAmount, upcomingCount, upcomingAmount } = summary;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const upcomingIn = items
    .filter((i) => {
      const due = new Date(i.dueDate.getFullYear(), i.dueDate.getMonth(), i.dueDate.getDate());
      return due >= startOfToday && i.direction === "GELIR";
    })
    .reduce((s, i) => s + i.amount, 0);
  const upcomingOut = items
    .filter((i) => {
      const due = new Date(i.dueDate.getFullYear(), i.dueDate.getMonth(), i.dueDate.getDate());
      return due >= startOfToday && i.direction === "GIDER";
    })
    .reduce((s, i) => s + i.amount, 0);

  function daysDiff(due: Date) {
    return Math.round((new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime() - startOfToday.getTime()) / 86400000);
  }

  function sourceLabel(item: (typeof items)[0]) {
    if (item.source === "FATURA") return "Fatura";
    if (item.method === "CEK") return "Çek";
    if (item.method === "SENET") return "Senet";
    return finMethod(item.method ?? "VADELI").label;
  }

  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Vade Panosu (Fatura + Çek/Senet)</h2>
        {overdueCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
            <AlertTriangle className="h-3 w-3" /> {overdueCount} vadesi geçmiş · {fmtTRY(overdueAmount)}
          </span>
        )}
        {upcomingCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
            <CalendarClock className="h-3 w-3" /> Yaklaşan: {fmtTRY(upcomingAmount)}
          </span>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="erp-card rounded-xl p-4">
          <p className="text-xs font-medium uppercase text-slate-400">Kasaya girecek (tahsilat)</p>
          <p className="mt-1 text-xl font-bold text-emerald-600">{fmtTRY(upcomingIn)}</p>
        </div>
        <div className="erp-card rounded-xl p-4">
          <p className="text-xs font-medium uppercase text-slate-400">Kasadan çıkacak (ödeme)</p>
          <p className="mt-1 text-xl font-bold text-rose-600">{fmtTRY(upcomingOut)}</p>
        </div>
      </div>

      <div className="overflow-x-auto erp-card rounded-2xl">
        <table className="w-full min-w-[860px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-[var(--color-panel-border)]">Kaynak</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-[var(--color-panel-border)]">Yön</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-[var(--color-panel-border)]">Açıklama / Cari</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-right font-medium dark:border-[var(--color-panel-border)]">Tutar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 font-medium dark:border-[var(--color-panel-border)]">Vade</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const dir = finDirection(item.direction);
              const days = daysDiff(item.dueDate);
              const overdue = days < 0;
              const title = item.referenceNo
                ? `${item.description} · ${item.referenceNo}`
                : item.description;
              return (
                <tr key={item.id} className="align-top transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 dark:border-[var(--color-panel-border)]">
                    <Badge className={item.source === "FATURA" ? "bg-sky-100 text-sky-700" : "bg-amber-100 text-amber-700"}>
                      {sourceLabel(item)}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 dark:border-[var(--color-panel-border)]">
                    <Badge className={dir.badge}>{dir.label}</Badge>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 dark:border-[var(--color-panel-border)]">
                    <p className="font-medium text-slate-700 dark:text-[var(--color-text)]">{title}</p>
                    {item.partyName && <p className="text-xs text-slate-400">{item.partyName}</p>}
                  </td>
                  <td className={`whitespace-nowrap border-b border-slate-100 px-5 py-3 text-right font-semibold dark:border-[var(--color-panel-border)] ${item.direction === "GELIR" ? "text-emerald-600" : "text-rose-600"}`}>
                    {fmtTRY(item.amount)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 dark:border-[var(--color-panel-border)]">
                    <span className={overdue ? "font-medium text-rose-600" : "text-slate-600 dark:text-[var(--color-text)]"}>{fmtDate(item.dueDate)}</span>
                    <span className="ml-1 text-xs text-slate-400">
                      {overdue ? `${Math.abs(days)} gün gecikti` : days === 0 ? "bugün" : `${days} gün kaldı`}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-3 text-right dark:border-[var(--color-panel-border)]">
                    {item.source === "FATURA" && item.invoiceId ? (
                      <Link href={`/modul/fatura/${item.invoiceId}`} className="text-xs font-semibold text-sky-600 hover:underline">
                        Faturada tahsilat
                      </Link>
                    ) : item.movementId ? (
                      <SettleButton id={item.movementId} settled={item.settled} label={item.direction === "GELIR" ? "Tahsil edildi" : "Ödendi"} />
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-400">Açık vade kalemi yok.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function TabCari({ isDemo }: { isDemo: boolean }) {
  const [{ customers, suppliers, receivableByCurrency, payableByCurrency, netByCurrency }, reconciliation] =
    await Promise.all([getCariSummary(isDemo), getCariReconciliation(isDemo)]);

  return (
    <div className="space-y-8">
      {reconciliation.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="mb-2 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-amber-800 dark:text-amber-300">
              Cari / Finans Mutabakat Uyarıları ({reconciliation.length})
            </h2>
          </div>
          <p className="mb-3 text-xs text-amber-700/80 dark:text-amber-400/80">
            Cari bakiye ile finans hareket listesi arasında tutarsızlık tespit edildi. Kayıtları düzeltmeden bakiyeler güvenilir olmaz.
          </p>
          <ul className="space-y-1.5">
            {reconciliation.slice(0, 10).map((issue, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                <Badge className={issue.severity === "HATA" ? "bg-rose-100 text-rose-700 shrink-0" : "bg-amber-100 text-amber-700 shrink-0"}>
                  {issue.severity}
                </Badge>
                {issue.invoiceId ? (
                  <Link href={`/modul/fatura/${issue.invoiceId}`} className="hover:underline">{issue.message}</Link>
                ) : (
                  <span>{issue.message}</span>
                )}
              </li>
            ))}
            {reconciliation.length > 10 && (
              <li className="text-xs italic text-amber-700 dark:text-amber-400">… ve {reconciliation.length - 10} kayıt daha.</li>
            )}
          </ul>
        </div>
      )}
      {reconciliation.length === 0 && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" /> Mutabakat kontrolü temiz: fatura ödemeleri ile finans hareketleri birebir eşleşiyor.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card rounded-xl p-4">
          <p className="text-xs font-medium uppercase text-slate-400">Toplam alacak</p>
          <p className="mt-1 text-xl font-bold text-emerald-600">{fmtMultiCurrency(receivableByCurrency)}</p>
        </div>
        <div className="erp-card rounded-xl p-4">
          <p className="text-xs font-medium uppercase text-slate-400">Toplam borç (tedarikçi)</p>
          <p className="mt-1 text-xl font-bold text-rose-600">{fmtMultiCurrency(payableByCurrency)}</p>
        </div>
        <div className="erp-card rounded-xl p-4">
          <p className="text-xs font-medium uppercase text-slate-400">Net pozisyon</p>
          <p className={`mt-1 text-xl font-bold ${(netByCurrency.TRY ?? 0) >= 0 ? "text-sky-600" : "text-amber-600"}`}>{fmtMultiCurrency(netByCurrency)}</p>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Müşteri Cari Bakiyeleri (Açık Alacaklar)</h2>
        <div className="overflow-hidden erp-card rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Müşteri</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Açık Fatura Toplamı</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Tahsilat</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Kalan Alacak</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Fatura</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-panel-border)]">
                {customers.map((c) => (
                  <tr key={c.partyId} className="hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50 transition">
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-700 dark:text-[var(--color-text)]">{c.partyName}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-slate-500">{fmtMultiCurrency(c.invoicedByCurrency)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-emerald-600">{fmtMultiCurrency(c.paidByCurrency)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-rose-600">{fmtMultiCurrency(c.byCurrency)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-slate-400">{c.openInvoiceCount}</td>
                  </tr>
                ))}
                {customers.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Açık müşteri alacağı yok.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Tedarikçi Borçlarımız</h2>
        <div className="overflow-hidden erp-card rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Tedarikçi</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Açık Fatura Toplamı</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Ödenen</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Kalan Borç</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Fatura</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-panel-border)]">
                {suppliers.map((s) => (
                  <tr key={s.partyId} className="hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50 transition">
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-700 dark:text-[var(--color-text)]">{s.partyName}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-slate-500">{fmtMultiCurrency(s.invoicedByCurrency)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-emerald-600">{fmtMultiCurrency(s.paidByCurrency)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-rose-600">{fmtMultiCurrency(s.byCurrency)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-slate-400">{s.openInvoiceCount}</td>
                  </tr>
                ))}
                {suppliers.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Açık tedarikçi borcu yok.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <FieldHint>
        Bakiye yalnızca kesilmiş ve tamamı tahsil edilmemiş faturalardan hesaplanır. Sipariş tutarları cari hesaba
        dahil edilmez. Fatura tahsilatı bu ekrandan değil, ilgili faturanın detay ekranından girilir.
      </FieldHint>
    </div>
  );
}
