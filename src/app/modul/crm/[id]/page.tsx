import Link from "next/link";
import { ArrowLeft, Clock, Mail, Building2, Hash, MapPin, User, Phone, Wallet, Receipt, TrendingDown, Landmark } from "lucide-react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPartyCariDetail } from "@/lib/cari-balance";
import { KARSILIKSIZ } from "@/lib/cari-etki";
import { fmtMultiCurrency } from "@/lib/format";
import { fmtMoney } from "@/lib/money";
import { requirePageAccess } from "@/lib/auth";
import { CRM_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { formatPaymentTermBadgeText } from "@/lib/payment-term";
import { customerStatus } from "@/lib/constants";
import { companyTypeLabel } from "@/lib/company-type";
import { resolvePrimaryContact, formatCrmField, crmFieldIsEmpty } from "@/lib/crm-contact";
import { serializeForClient } from "@/lib/serialize-client";
import { bankAccountsToRows } from "@/lib/cari-bank-accounts";
import { bankNameUpper, bankCodeUpper } from "@/lib/bank-text";
import CustomerCRMClient from "./CustomerCRMClient";
import Customer360Tabs from "./Customer360Tabs";
import CustomerContactLayer from "./CustomerContactLayer";
import { formatPhone, phoneTelHref } from "@/lib/phone";

export const dynamic = "force-dynamic";

function toTitleCaseTr(str: string | null | undefined) {
  if (!str) return str;
  return str.toLocaleLowerCase('tr-TR').split(' ').map(word => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1)).join(' ');
}

function toSentenceCaseTr(str: string | null | undefined) {
  if (!str) return str;
  return str.charAt(0).toLocaleUpperCase('tr-TR') + str.slice(1).toLocaleLowerCase('tr-TR');
}

function toUpperCaseTr(str: string | null | undefined) {
  if (!str) return str;
  return str.toLocaleUpperCase('tr-TR');
}

function DetailItem({ label, value, icon, colSpan = "", href }: { label: string, value: any, icon: React.ReactNode, colSpan?: string, href?: string }) {
  const emptyCls = "text-slate-400 dark:text-zinc-500 italic";
  const isEmpty = crmFieldIsEmpty(value);
  return (
    <div className={`flex min-w-0 flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-4 transition-colors hover:bg-slate-50 dark:border-white/5 dark:bg-white/[0.02] dark:hover:bg-white/[0.04] ${colSpan}`}>
      <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
        <span className="text-sky-500/70 dark:text-sky-400/70">{icon}</span>
        {label}
      </span>
      <span className={`min-w-0 text-sm [overflow-wrap:anywhere] ${isEmpty ? emptyCls : "font-medium text-slate-900 dark:text-slate-100"}`}>
        {href && !isEmpty ? (
          <a href={href} className="hover:text-sky-600 hover:underline dark:hover:text-sky-400">{formatCrmField(value)}</a>
        ) : (
          formatCrmField(value)
        )}
      </span>
    </div>
  );
}

export default async function CustomerDetailPage({ 
  params,
  searchParams 
}: { 
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const s = await searchParams;
  const pageParam = Number(s.page) || 1;
  const limit = 10;
  const skip = (pageParam - 1) * limit;
  const { session } = await requirePageAccess([...CRM_VIEW_ROLES]);
  const scope = demoFilter(session);

  const customer = await prisma.customer.findFirst({
    where: { id, isDemo: scope.isDemo },
    include: {
      orders: { orderBy: { createdAt: "desc" }, take: 5 },
      quotes: { orderBy: { createdAt: "desc" }, take: 5 },
      activities: { orderBy: { createdAt: "desc" }, take: 50 },
      contacts: { orderBy: { isDefault: "desc" }, take: 50 },
      bankAccounts: { orderBy: { sortOrder: "asc" } },
    },
  });

  const supplier = !customer
    ? await prisma.supplier.findFirst({
        where: { id, isDemo: scope.isDemo },
        include: {
          orders: { orderBy: { createdAt: "desc" }, take: 5 },
          activities: { orderBy: { createdAt: "desc" }, take: 50 },
          contacts: { orderBy: { isDefault: "desc" }, take: 50 },
          bankAccounts: { orderBy: { sortOrder: "asc" } },
        },
      })
    : null;

  if (!customer && !supplier) notFound();

  const isSupplier = !customer;
  const entity = customer || supplier!;

  const financialMovements = await prisma.financialMovement.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      OR: [
        { customerId: entity.id },
        { supplierId: entity.id },
      ]
    },
    orderBy: { date: "desc" },
    take: 50,
  });

  const timeline = [
    ...(customer?.activities || supplier?.activities || []).map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      detail: a.detail,
      reminderDate: a.reminderDate,
      createdByName: a.createdByName,
      at: a.createdAt,
    })),
    ...(customer?.quotes || []).map((q) => ({
      id: `q-${q.id}`,
      type: "TEKLIF",
      title: `Teklif ${q.quoteNo}`,
      detail: `${q.status} · ${q.totalAmount} ${q.currency}`,
      createdByName: null as string | null,
      at: q.createdAt,
    })),
    ...(customer?.orders || supplier?.orders || []).map((o) => ({
      id: `o-${o.id}`,
      type: "SIPARIS",
      title: `Sipariş ${o.orderNo}`,
      detail: o.status,
      createdByName: null as string | null,
      at: o.createdAt,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const ordersCount = await prisma.order.count({
    where: { isDemo: scope.isDemo, deletedAt: null, OR: [{ customerId: entity.id }, { supplierId: entity.id }] },
  });
  const ordersList = await prisma.order.findMany({
    where: { isDemo: scope.isDemo, deletedAt: null, OR: [{ customerId: entity.id }, { supplierId: entity.id }] },
    orderBy: { createdAt: "desc" },
    skip,
    take: limit,
  });

  const quotesList = await prisma.quote.findMany({
    where: { isDemo: scope.isDemo, deletedAt: null, customerId: entity.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const invoicesList = await prisma.invoice.findMany({
    where: { isDemo: scope.isDemo, deletedAt: null, OR: [{ customerId: entity.id }, { supplierId: entity.id }] },
    orderBy: { issueDate: "desc" },
    take: 50,
  });

  const stockMovements = await prisma.stockMovement.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      OR: [
        { customerId: entity.id },
        { order: { customerId: entity.id } },
        { supplierId: entity.id },
        { order: { supplierId: entity.id } }
      ]
    },
    include: { material: { select: { code: true, name: true, unit: true } } },
    orderBy: { date: "desc" },
    take: 50,
  });

  const documentsList = await prisma.document.findMany({
    where: { isDemo: scope.isDemo, customerId: entity.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const cariDetail = await getPartyCariDetail(
    entity.id,
    isSupplier ? "SUPPLIER" : "CUSTOMER",
    scope.isDemo,
  );

  const paraYazi = (b: Record<string, number>) =>
    Object.keys(b).some((c) => c !== "TRY") ? fmtMultiCurrency(b) : fmtMoney(b.TRY ?? 0);
  const akis = await prisma.financialMovement.groupBy({
    by: ["direction", "currency"],
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      AND: [
        { OR: [{ customerId: entity.id }, { supplierId: entity.id }] },
        { OR: [{ category: null }, { category: { not: KARSILIKSIZ } }] },
      ],
    },
    _sum: { amount: true },
  });
  const akisToplami = (yon: string) =>
    paraYazi(Object.fromEntries(akis.filter((a) => a.direction === yon).map((a) => [a.currency, Number(a._sum.amount ?? 0)])));

  const st = customerStatus(entity.status);
  const primaryContact = resolvePrimaryContact(entity.contacts || [], {
    contactName: entity.contactName,
    phone: entity.phone,
    email: entity.email,
  });
  const emptyCls = "text-slate-400 dark:text-zinc-500 italic";
  const bankRows = (entity.bankAccounts ?? []).length > 0 ? bankAccountsToRows(entity.bankAccounts) : [];

  const ordersForClient = serializeForClient(ordersList);
  const quotesForClient = serializeForClient(quotesList);
  const invoicesForClient = serializeForClient(invoicesList);
  const stockForClient = serializeForClient(stockMovements);
  const financeForClient = serializeForClient(financialMovements);
  const documentsForClient = serializeForClient(documentsList);
  const timelineForClient = serializeForClient(timeline);

  return (
    <div className="mx-auto max-w-4xl px-8 py-10">
      <Link href="/modul/crm" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" /> CRM Listesi
      </Link>

      <header className="mb-8 erp-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between border-b border-slate-100 dark:border-white/5 pb-6">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-600/10 text-2xl font-bold text-blue-600 dark:from-blue-500/20 dark:to-blue-400/5 dark:text-blue-400 border border-blue-500/20 shadow-sm">
              {entity.companyName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Badge className={isSupplier ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"}>
                  {isSupplier ? "Tedarikçi" : "Müşteri"}
                </Badge>
                <Badge className={st.badge}>{st.label}</Badge>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{toUpperCaseTr(entity.companyName)}</h1>
              <div className="mt-1 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <span className="font-mono bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded text-xs">{entity.code}</span>
                {!isSupplier && (entity as any).sector && (
                  <>
                    <span>•</span>
                    <span>{toTitleCaseTr((entity as any).sector)}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
        <CustomerContactLayer 
          contacts={entity.contacts || []} 
          fallback={{
            contactName: entity.contactName,
            phone: entity.phone,
            email: entity.email,
          }}
        />

        <div className="mb-8">
          <div className="mb-4 flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">Cari Bakiye</h3>
            <div className="h-px flex-1 bg-slate-100 dark:bg-white/5"></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className={`flex flex-col rounded-xl border p-4 ${cariDetail.balance > 0.01 ? "border-rose-200 bg-rose-50/60 dark:border-rose-900/40 dark:bg-rose-950/20" : cariDetail.balance < -0.01 ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-950/20" : "border-slate-100 bg-slate-50/50 dark:border-white/5 dark:bg-white/[0.02]"}`}>
              <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                <Wallet className="w-3.5 h-3.5 text-rose-500/70" />
                {isSupplier ? "Kalan Borcumuz" : "Kalan Alacak (Bakiye)"}
              </span>
              <span className={`text-lg font-bold ${cariDetail.balance > 0.01 ? "text-rose-600 dark:text-rose-400" : cariDetail.balance < -0.01 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-700 dark:text-zinc-200"}`}>
                {Object.keys(cariDetail.byCurrency).some((c) => c !== "TRY")
                  ? fmtMultiCurrency(cariDetail.byCurrency)
                  : fmtMoney(Math.abs(cariDetail.balance))}
                {cariDetail.balance < -0.01 && <span className="ml-1 text-xs font-medium">({isSupplier ? "alacaklıyız" : "avans/fazla ödeme"})</span>}
              </span>
            </div>
            <div className="flex flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/5 dark:bg-white/[0.02]">
              <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                <Receipt className="w-3.5 h-3.5 text-sky-500/70" />
                Açık Fatura
              </span>
              <span className="text-lg font-bold text-slate-800 dark:text-zinc-100">
                {paraYazi(cariDetail.openByCurrency)}
                <span className="ml-1.5 text-xs font-medium text-slate-400">{cariDetail.openInvoiceCount} fatura{cariDetail.draftInvoiceCount > 0 ? ` · ${cariDetail.draftInvoiceCount} taslak` : ""}</span>
              </span>
            </div>
            <div className="flex flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/5 dark:bg-white/[0.02]">
              <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                <TrendingDown className="w-3.5 h-3.5 text-emerald-500/70" />
                {isSupplier ? "Ödenen" : "Tahsil Edilen"} (Açık Faturalara)
              </span>
              <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{paraYazi(cariDetail.paidByCurrency)}</span>
            </div>
          </div>
          {cariDetail.draftInvoiceCount > 0 && (
            <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">
              ⚠ {cariDetail.draftInvoiceCount} taslak fatura bakiyeye işlenmiyor — kesildiğinde (KESİLDİ) cari borca yansır.
            </p>
          )}
        </div>

        <div className="mb-8">
          <div className="mb-4 flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">Kurumsal Bilgiler</h3>
            <div className="h-px flex-1 bg-slate-100 dark:bg-white/5"></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <DetailItem 
              label="Vade" 
              value={formatPaymentTermBadgeText(entity.paymentTermType, entity.paymentTermDays, entity.paymentTermDayOfMonth, { months: entity.paymentTermMonths, week: entity.paymentTermWeek, weekday: entity.paymentTermWeekday })} 
              icon={<Clock className="w-3.5 h-3.5" />} 
            />
            <DetailItem label="Vergi Dairesi" value={toUpperCaseTr(entity.taxOffice)} icon={<Building2 className="w-3.5 h-3.5" />} />
            <DetailItem label="Vergi No" value={entity.taxNumber} icon={<Hash className="w-3.5 h-3.5" />} />
            <DetailItem label="Şirket Türü" value={companyTypeLabel(entity.companyType)} icon={<Building2 className="w-3.5 h-3.5" />} />
            <DetailItem label="Firma Telefonu" value={formatPhone(entity.phone)} href={entity.phone ? `tel:${phoneTelHref(entity.phone)}` : undefined} icon={<Phone className="w-3.5 h-3.5" />} />
            <DetailItem label="Firma E-postası" value={entity.email} href={entity.email ? `mailto:${entity.email}` : undefined} colSpan="sm:col-span-1 lg:col-span-2" icon={<Mail className="w-3.5 h-3.5" />} />
            <DetailItem label="Fatura Adresi" value={toSentenceCaseTr(entity.billingAddress ?? entity.address)} colSpan={isSupplier ? "sm:col-span-2 lg:col-span-2" : "sm:col-span-1 lg:col-span-2"} icon={<MapPin className="w-3.5 h-3.5" />} />
            {!isSupplier && (
              <DetailItem label="Sevk Adresi" value={toSentenceCaseTr((entity as any).shippingAddress)} colSpan="sm:col-span-2 lg:col-span-4" icon={<MapPin className="w-3.5 h-3.5" />} />
            )}
          </div>
        </div>

        <div>
          <div className="mb-4 flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">Banka Hesapları</h3>
            <div className="h-px flex-1 bg-slate-100 dark:bg-white/5"></div>
          </div>
          {bankRows.length === 0 ? (
            <p className={`text-sm ${emptyCls}`}>Banka hesabı eklenmemiş.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {bankRows.map((b, i) => (
                <div key={i} className="flex min-w-0 flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                    <span className="text-sky-500/70 dark:text-sky-400/70"><Landmark className="w-3.5 h-3.5" /></span>
                    {bankNameUpper(b.bankName) || "Banka adı yok"}
                    <span className="ml-auto rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">{b.currency}</span>
                  </span>
                  <span className={`font-mono text-sm [overflow-wrap:anywhere] ${b.iban ? "font-medium text-slate-900 dark:text-slate-100" : emptyCls}`}>
                    {b.iban || "IBAN yok"}
                  </span>
                  {(b.branchName || b.branchCode || b.swiftCode) && (
                    <span className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
                      {[b.branchName && `Şube: ${bankNameUpper(b.branchName)}`, b.branchCode && `Kod: ${bankCodeUpper(b.branchCode)}`, b.swiftCode && `SWIFT: ${b.swiftCode}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </header>

      <Customer360Tabs 
        orders={ordersForClient}
        ordersCount={ordersCount}
        page={pageParam}
        limit={limit}
        quotes={quotesForClient}
        invoices={invoicesForClient}
        stockMovements={stockForClient}
        financialMovements={financeForClient}
        documents={documentsForClient}
      >
        <CustomerCRMClient 
          entityId={entity.id} 
          isSupplier={isSupplier} 
          timeline={timelineForClient}
          contacts={entity.contacts || []}
          financialMovements={financeForClient}
          bakiye={{
            yazi: Object.keys(cariDetail.byCurrency).some((c) => c !== "TRY")
              ? fmtMultiCurrency(cariDetail.byCurrency)
              : fmtMoney(Math.abs(cariDetail.balance)),
            yon: (cariDetail.balance > 0.01 ? 1 : cariDetail.balance < -0.01 ? -1 : 0) as 1 | 0 | -1,
            giris: akisToplami("GELIR"),
            cikis: akisToplami("GIDER"),
          }}
        />
      </Customer360Tabs>
    </div>
  );
}
