import Link from "next/link";
import { ArrowLeft, FileText, Layers, Trophy, Percent, Search, Users, History, Download } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession, requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { moneyNum, fmtMoney } from "@/lib/money";
import { Badge } from "@/components/Badge";
import { orderSource, orderPriority } from "@/lib/constants";
import NewQuoteForm from "./NewQuoteForm";
import DraftRows from "./DraftRows";
import { creatorLabel } from "@/lib/creator";
import QuoteActions from "./QuoteActions";
import QuoteHistoryModal from "./QuoteHistoryModal";
import { getCostCalculationSettings } from "@/lib/cost-settings";
import { quotePartyName, quotePartyCode, PARTY_BADGE, buildCariPartyList } from "@/lib/quote-party";
import { listDealContacts } from "@/lib/deal-contacts";
import { quoteValidityState, countExpiringQuotes } from "@/lib/quote-validity";
import HoverInfo from "@/components/HoverInfo";
import { ERP_FIELD } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

function fxEquiv(amount: number, currency: string, rate: number | null) {
  if (!rate || currency === "TRY") return null;
  const tryVal = amount * rate;
  return fmtMoney(tryVal, "TRY");
}

export default async function TeklifPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN"]);

  const [quotes, customers, suppliers, costSettings, materials, customerPartsRaw] = await Promise.all([
    prisma.quote.findMany({
      where: {
        isDemo: scope.isDemo,
        deletedAt: null,
        ...(query
          ? {
              OR: [
                { quoteNo: { contains: query } },
                { orderNo: { contains: query } },
                { customer: { companyName: { contains: query } } },
                { supplier: { companyName: { contains: query } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { companyName: true, code: true } },
        supplier: { select: { companyName: true, code: true } },
        _count: { select: { items: true } },
        items: {
          select: {
            id: true,
            productCode: true,
            description: true,
            technicalDrawing: true,
          },
        },
        dealContacts: {
          include: { customerContact: { select: { name: true, title: true } } },
        },
      },
    }),
    prisma.customer.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null, status: { not: "KAYBEDILMIS" } },
      orderBy: { companyName: "asc" },
      select: {
        id: true,
        code: true,
        companyName: true,
        paymentTermDays: true,
        contactName: true,
        contacts: { select: { id: true, name: true, title: true, isDefault: true } },
      },
    }),
    prisma.supplier.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: {
        id: true,
        code: true,
        companyName: true,
        paymentTermDays: true,
        contactName: true,
        contacts: { select: { id: true, name: true, title: true, isDefault: true } },
      },
    }),
    getCostCalculationSettings(),
    prisma.material.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null, category: "URUN" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        partyProductCode: true,
        name: true,
        unit: true,
        currentStock: true,
        rawMaterial: true,
        netWeightGr: true,
      },
    }),
    prisma.customerPart.findMany({
      select: { customerId: true, supplierId: true, materialId: true, customerPartCode: true },
    }),
  ]);

  const parties = buildCariPartyList(customers, suppliers);

  const productStockOpts = materials.map((m) => ({
    id: m.id,
    code: m.code,
    name: m.name,
    unit: m.unit,
    currentStock: m.currentStock,
    partyProductCode: m.partyProductCode || "",
    rawMaterial: m.rawMaterial,
    netWeightGr: m.netWeightGr,
  }));

  const customerParts = customerPartsRaw.flatMap((p) => {
    const partyId = p.customerId ?? p.supplierId;
    return partyId
      ? [{ partyId, materialId: p.materialId, customerPartCode: p.customerPartCode }]
      : [];
  });

  const open = quotes.filter((q) => ["TASLAK", "GONDERILDI", "REVIZE"].includes(q.status));
  const won = quotes.filter((q) => q.status === "KABUL");
  const lost = quotes.filter((q) => q.status === "RED");
  const wonAmount = won.reduce((s, q) => {
    const amt = moneyNum(q.totalAmount);
    if (q.currency === "TRY") return s + amt;
    const rate = q.exchangeRate ? moneyNum(q.exchangeRate) : 1;
    return s + amt * rate;
  }, 0);
  const decided = won.length + lost.length;
  const winRate = decided > 0 ? Math.round((won.length / decided) * 1000) / 10 : 0;

  const expiring = countExpiringQuotes(quotes);

  const cards = [
    {
      label: "Açık Teklif",
      value: String(open.length),
      hint:
        expiring.expired > 0
          ? `${expiring.expired} tanesinin süresi doldu`
          : expiring.soon > 0
            ? `${expiring.soon} tanesi bu hafta doluyor`
            : null,
      hintTone: expiring.expired > 0 ? "danger" : "warn",
      icon: Layers,
      color: "from-sky-500 to-blue-600",
    },
    { label: "Kazanılan", value: String(won.length), hint: null, hintTone: "warn", icon: Trophy, color: "from-emerald-500 to-green-600" },
    { label: "Kazanılan Tutar", value: fmtMoney(wonAmount, "TRY"), hint: null, hintTone: "warn", icon: FileText, color: "from-violet-500 to-purple-600" },
    {
      label: "Kazanma Oranı",
      value: `%${winRate}`,
      hint: decided > 0 ? `${won.length}/${decided} sonuçlanan teklif` : "henüz sonuçlanan teklif yok",
      hintTone: "warn",
      icon: Percent,
      color: "from-amber-500 to-orange-600",
    },
  ];

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-zinc-100">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Teklif & Satış Pipeline</h1>
            <p className="text-sm text-slate-500">Taslak → Gönderildi → Revize / Pazarlık → Onaylandı · dinamik maliyet</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/api/reports/export?report=teklif&format=xlsx"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-emerald-500/10 px-4 text-sm font-medium text-emerald-600 transition hover:bg-emerald-500/20 dark:bg-emerald-500/20 dark:text-emerald-400 dark:hover:bg-emerald-500/30"
          >
            <Download className="h-4 w-4" />
            Excel İndir
          </a>
          <NewQuoteForm creatorName={creatorLabel(session)} parties={parties} initialCostSettings={costSettings} productStocks={productStockOpts} customerParts={customerParts} />
        </div>
      </header>

      <form method="get" className="mb-5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Teklif no, bağlı sipariş veya cari ara..."
            className={`${ERP_FIELD} py-2 pl-9 pr-3 text-slate-700 dark:text-[var(--color-text)]`}
          />
        </div>
      </form>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="erp-card rounded-2xl p-5">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-xl font-bold text-slate-900 dark:text-[var(--color-heading)]">{c.value}</p>
              <p className="text-sm text-slate-500">{c.label}</p>
              {c.hint && (
                <p
                  className={`mt-1 text-[11px] font-medium leading-tight ${
                    c.hintTone === "danger"
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-400 dark:text-zinc-100/40"
                  }`}
                >
                  {c.hint}
                </p>
              )}
            </div>
          );
        })}
      </section>

      <div className="overflow-x-auto erp-card rounded-2xl min-h-[400px] pb-24">
        <table className="erp-data-table w-full min-w-[1000px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-white/[0.03] dark:text-zinc-100/40">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Teklif No</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Cari</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Kalem</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Kaynak / Öncelik</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Tutar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Tarihler</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 !text-center font-medium dark:border-white/[0.08]">Durum / İşlem</th>
            </tr>
          </thead>
          <tbody>
            <DraftRows hasQuotes={quotes.length > 0} />
            {quotes.map((q) => {
              const amount = moneyNum(q.totalAmount);
              const rate = q.exchangeRate != null ? moneyNum(q.exchangeRate) : null;
              const tryEq = fxEquiv(amount, q.currency, rate);

              let history: any[] = [];
              try {
                history = (Array.isArray((q as any).historyJson) ? (q as any).historyJson : []) as any[];
              } catch {}
              const isRevised = history.length > 1;

              const src = orderSource((q as any).source || "MANUEL");
              const pri = orderPriority((q as any).priority || "NORMAL");

              return (
                <tr key={q.id} className="group align-middle transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]">
                    <div className="flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        <span className="font-mono text-[13px] font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">{q.quoteNo}</span>
                        <HoverInfo
                          side="bottom"
                          icon={<QuoteHistoryModal historyJson={(q as any).historyJson} quoteNo={q.quoteNo} />}
                        >
                          <span className="mb-1 block font-semibold text-white">
                            {((q as any).createdByName || "Sistem Yöneticisi").split(" (")[0]} oluşturdu
                          </span>
                          <span className="block text-white/70">{fmtDate(q.createdAt)}</span>
                          {isRevised && (
                            <span className="mt-1 block text-amber-300">
                              {history.length - 1} kez düzenlendi · son: {fmtDate(new Date(history[history.length - 1].date))}
                            </span>
                          )}
                          {q.lostReason && (
                            <span className="mt-1 block text-rose-300">Kayıp nedeni: {q.lostReason}</span>
                          )}
                          <span className="mt-1.5 block text-white/40">Tam geçmiş için tıkla</span>
                        </HoverInfo>
                      </div>
                      {q.orderNo && (
                        <Link
                          href={`/modul/siparis?q=${q.orderNo}`}
                          className="mt-1 inline-flex w-fit items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 transition whitespace-nowrap"
                        >
                          Bağlı Sipariş: {q.orderNo}
                        </Link>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]">
                    <div className="flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1.5">
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${PARTY_BADGE[(q.partyType === "TEDARIKCI" ? "TEDARIKCI" : "MUSTERI")].className}`}>
                          {PARTY_BADGE[(q.partyType === "TEDARIKCI" ? "TEDARIKCI" : "MUSTERI")].label}
                        </span>
                        <p className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap truncate max-w-[180px]" title={quotePartyName(q)}>
                          {quotePartyName(q)}
                        </p>
                        {(() => {
                          const kisiler = listDealContacts((q as any).dealContacts ?? []);
                          if (kisiler.length === 0) return null;
                          return (
                            <HoverInfo
                              side="bottom"
                              icon={
                                <span className="inline-flex items-center gap-0.5 text-slate-400 transition-colors hover:text-sky-500">
                                  <Users className="h-3.5 w-3.5" />
                                  {kisiler.length > 1 && (
                                    <span className="text-[10px] font-semibold leading-none">{kisiler.length}</span>
                                  )}
                                </span>
                              }
                            >
                              <span className="mb-1.5 block font-semibold text-white">İlgili Kişiler</span>
                              {kisiler.map((k, ix) => (
                                <span key={ix} className="mb-1 block last:mb-0">
                                  <span className="text-white">{k.name}</span>
                                  {k.title && <span className="text-white/60"> · {k.title}</span>}
                                  {k.isPrimary && (
                                    <span className="ml-1 rounded bg-sky-500/25 px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-sky-200">
                                      yetkili
                                    </span>
                                  )}
                                </span>
                              ))}
                            </HoverInfo>
                          );
                        })()}
                      </div>
                      <span className="font-mono text-[11px] leading-tight text-slate-400 dark:text-zinc-100/35 mt-0.5">{quotePartyCode(q)}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle text-slate-500 dark:border-white/[0.12]">{q._count.items}</td>
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <Badge className={src.badge}>{src.label}</Badge>
                      {q.priority === "ACIL" ? (
                        <Badge className={pri.badge}>{pri.label}</Badge>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-zinc-100/35">{pri.label}</span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]">
                    <div className="flex flex-col items-center justify-center">
                      <p className="font-semibold text-[13px] leading-tight text-slate-900 dark:text-zinc-100">{fmtMoney(q.totalAmount, q.currency)}</p>
                      {rate && q.currency !== "TRY" && (
                        <p className="text-[11px] leading-tight text-slate-400 dark:text-zinc-100/35 mt-0.5">
                          Kur {rate.toFixed(4)} · ≈ {tryEq}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]">
                    <div className="flex flex-col items-center justify-center">
                      <p className="text-[12px] font-medium leading-tight text-slate-800 dark:text-zinc-100">Oluşturma: {fmtDate(q.createdAt)}</p>
                      {q.validUntil && (() => {
                        const bitti = q.status === "KABUL" || q.status === "RED";
                        const v = bitti ? null : quoteValidityState(q.validUntil);
                        return (
                          <span className="mt-0.5 inline-flex items-center gap-1">
                            <span className="text-[11px] leading-tight text-slate-400 dark:text-zinc-100/35">
                              Geçerlilik: {fmtDate(q.validUntil)}
                            </span>
                            {v && v.tone !== "ok" && (
                              <span className={`rounded px-1.5 py-px text-[10px] font-semibold ${v.badgeClass}`}>
                                {v.label}
                              </span>
                            )}
                          </span>
                        );
                      })()}
                      {(q as any).leadTimeDays > 0 && (
                        <p className="text-[11px] leading-tight text-indigo-500/70 dark:text-indigo-400/70 mt-0.5 font-medium">Termin: {(q as any).leadTimeDays} Gün</p>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 px-5 py-3 text-center align-middle dark:border-white/[0.12]">
                    <div className="flex justify-center">
                      <QuoteActions id={q.id} status={q.status} items={q.items} orderNo={q.orderNo} isAdmin={session?.role === "ADMIN"} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
