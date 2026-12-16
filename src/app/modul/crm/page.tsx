import Link from "next/link";
import { ArrowLeft, Users, Search, Eye } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCustomerCariBalances, getSupplierCariBalances } from "@/lib/cari-balance";
import { fmtMultiCurrency } from "@/lib/format";
import { fmtMoney } from "@/lib/money";
import { getSession, requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import PaymentTermBadge from "@/components/crm/PaymentTermBadge";
import { customerSegment, supplierSegment } from "@/lib/constants";
import { companyTypeLabel, companyTypeShort } from "@/lib/company-type";
import NewCustomerForm from "./NewCustomerForm";
import NewSupplierForm from "./NewSupplierForm";
import CrmDraftRows from "./CrmDraftRows";
import CustomerStatusSelect from "./CustomerStatusSelect";
import SupplierStatusSelect from "./SupplierStatusSelect";
import EditCustomerButton from "./EditCustomerButton";
import EditSupplierButton from "./EditSupplierButton";
import CariHistoryButton from "./CariHistoryButton";
import SegmentInfo from "@/components/SegmentInfo";
import SupplierSegmentInfo from "@/components/SupplierSegmentInfo";
import SoftDeleteButton from "@/components/SoftDeleteButton";
import { softDeleteCustomer, softDeleteSupplier } from "./actions";
import CrmExportButtons from "./CrmExportButtons";
import CustomerContactsModal from "./CustomerContactsModal";
import LiveSearch from "@/components/crm/LiveSearch";

export const dynamic = "force-dynamic";

import { Pagination } from "@/components/Pagination";
import { parsePaginationParams, prismaSkipTake } from "@/lib/pagination";
import { fmtDate } from "@/lib/format";
import { normalizeSearchText } from "@/lib/search";
import { formatPhone } from "@/lib/phone";
import { formatPaymentTermBadgeText } from "@/lib/payment-term";

export default async function CrmPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tip?: string; page?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const { tip } = sp;
  const params = parsePaginationParams(sp);
  const query = params.q ?? "";
  const type = tip ?? "musteri";
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN", "URETIM_SEFI", "DEPO", "MUHASEBE"]);

  const normalizedQuery = normalizeSearchText(query);

  const companySettings = (await prisma.companySettings.findFirst({
    where: { id: scope.isDemo ? "demo" : "default" },
  })) || {
    companyName: "",
    contactName: "",
    phone: "",
    email: "",
    taxOffice: "",
    taxNumber: "",
    address: "",
    mersisNo: "",
    logo: null,
  };

  const customers = type !== "tedarikci"
    ? await prisma.customer.findMany({
      where: {
        isDemo: scope.isDemo,
        deletedAt: null,
        ...(query
          ? {
            searchIndex: { contains: normalizedQuery }
          }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { orders: true } },
        contacts: true,
        bankAccounts: { orderBy: { sortOrder: "asc" } },
      },
      ...prismaSkipTake(params),
    })
    : [];

  const totalCustomers = type !== "tedarikci" ? await prisma.customer.count({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      ...(query
        ? {
          searchIndex: { contains: normalizedQuery }
        }
        : {}),
    }
  }) : 0;

  const suppliers = type !== "musteri"
    ? await prisma.supplier.findMany({
      where: {
        isDemo: scope.isDemo,
        deletedAt: null,
        ...(query
          ? {
            searchIndex: { contains: normalizedQuery }
          }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        contacts: true,
        bankAccounts: { orderBy: { sortOrder: "asc" } },
        _count: { select: { orders: true } }
      },
      ...prismaSkipTake(params)
    })
    : [];

  const totalSuppliers = type !== "musteri" ? await prisma.supplier.count({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      ...(query
        ? {
          searchIndex: { contains: normalizedQuery }
        }
        : {}),
    }
  }) : 0;

  const totalCount = type === "tedarikci" ? totalSuppliers : type === "musteri" ? totalCustomers : Math.max(totalCustomers, totalSuppliers);
  const displayTotal = type === "tedarikci" ? totalSuppliers : type === "musteri" ? totalCustomers : totalCustomers + totalSuppliers;

  const getTabCls = (active: boolean, colorType: "musteri" | "tedarikci" | "tum") => {
    const base = "rounded-lg px-4 py-2 text-sm font-medium transition-all";
    if (!active) {
      return `${base} text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800/50`;
    }
    if (colorType === "musteri") {
      return `${base} bg-blue-500 text-white shadow-md shadow-blue-500/20 dark:bg-blue-600 dark:shadow-blue-900/30`;
    }
    if (colorType === "tedarikci") {
      return `${base} bg-amber-500 text-white shadow-md shadow-amber-500/20 dark:bg-amber-600 dark:shadow-amber-900/30`;
    }
    return `${base} bg-gradient-to-r from-blue-500 to-amber-500 text-white shadow-md shadow-blue-500/10 dark:from-blue-600 dark:to-amber-600`;
  };

  const [musteriBakiye, tedarikciBakiye] = await Promise.all([
    type !== "tedarikci" ? getCustomerCariBalances(scope.isDemo) : [],
    type !== "musteri" ? getSupplierCariBalances(scope.isDemo) : [],
  ]);
  const bakiyeler = new Map([...musteriBakiye, ...tedarikciBakiye].map((b) => [b.partyId, b.byCurrency]));
  const bakiyeYazi = (b: Record<string, number>) =>
    Object.keys(b).some((c) => c !== "TRY") ? fmtMultiCurrency(b) : fmtMoney(b.TRY ?? 0);

  const rawData = type === "tedarikci" ? suppliers : type === "tum" ? [...customers, ...suppliers] : customers;
  const exportData = rawData.map((item: any) => {
    const isCustomer = 'sector' in item;
    
    const bakiye = bakiyeler.get(item.id) ?? {};
    const defaultContact = item.contacts && item.contacts.length > 0 ? item.contacts[0] : null;
    const resolvedContactName = item.contactName || (defaultContact ? defaultContact.name : "") || "—";
    const resolvedPhone = formatPhone(item.phone || (defaultContact ? defaultContact.phone : "")) || "—";
    const resolvedEmail = item.email || (defaultContact ? defaultContact.email : "") || "—";

    return {
      tip: isCustomer ? "Müşteri" : "Tedarikçi",
      partyType: isCustomer ? "MUSTERI" : "TEDARIKCI",
      code: item.code || "",
      companyName: item.companyName || "",
      contactName: resolvedContactName,
      phone: resolvedPhone,
      email: resolvedEmail,
      taxOffice: item.taxOffice || "—",
      taxNumber: item.taxNumber || "—",
      address: item.address || "—",
      billingAddress: item.billingAddress || "",
      paymentTermDays: item.paymentTermDays || 0,
      paymentTermLabel: formatPaymentTermBadgeText(
        item.paymentTermType,
        item.paymentTermDays || 0,
        item.paymentTermDayOfMonth,
        { months: item.paymentTermMonths, week: item.paymentTermWeek, weekday: item.paymentTermWeekday },
      ),
      balance: bakiye.TRY ?? 0,
      balanceText: Object.keys(bakiye).some((c) => c !== "TRY") ? fmtMultiCurrency(bakiye).replace(/−/g, "-") : undefined,
      status: item.status || "—"
    };
  });

  const renderCustomerRow = (c: (typeof customers)[number]) => {
    const seg = c.segment ? customerSegment(c.segment) : null;
    const bakiye = bakiyeler.get(c.id) ?? {};

    return (
      <tr key={c.id} className="transition-colors hover:bg-blue-100/70 dark:hover:bg-blue-400/[0.05]">
        <td className="px-6 py-4 whitespace-nowrap"><Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2 py-1 rounded-md text-xs">Müşteri</Badge></td>
        <td className="px-6 py-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{c.code}</td>
        <td className="px-6 py-4 max-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Link href={`/modul/crm/${c.id}`} className="group inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-blue-600 dark:text-neutral-200 dark:hover:text-blue-400 truncate min-w-0">
              <span className="truncate">{c.companyName}</span>
              <Eye className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100" />
            </Link>
            {c.companyType && (
              <span title={companyTypeLabel(c.companyType) ?? undefined} className="shrink-0">
                <Badge className="bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400 px-1.5 py-0 text-[10px]">{companyTypeShort(c.companyType)}</Badge>
              </span>
            )}
            {c.contacts && c.contacts.length > 0 && (
              <CustomerContactsModal customerName={c.companyName} contacts={c.contacts} />
            )}
          </div>
          <div className="flex items-center gap-1 mt-0.5 min-w-0">
            {c.contactName && <span className="text-xs text-slate-400 truncate">{c.contactName}</span>}
          </div>
        </td>
        <td className="px-6 py-4 pr-6 max-w-0">
          <div className="truncate overflow-hidden text-ellipsis whitespace-nowrap">
            {seg ? <Badge className={`${seg.badge} truncate max-w-full block`}>{seg.label}</Badge> : "—"}
          </div>
        </td>
        <td className="px-6 py-4 whitespace-nowrap">
          <PaymentTermBadge
            type={c.paymentTermType}
            days={c.paymentTermDays}
            dayOfMonth={c.paymentTermDayOfMonth}
            monthWeekDay={{ months: c.paymentTermMonths, week: c.paymentTermWeek, weekday: c.paymentTermWeekday }}
          />
        </td>
        <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">{c._count.orders}</td>
        <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">{fmtDate(c.lastOrderDate)}</td>
        <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
          {bakiyeYazi(bakiye)}
        </td>
        <td className="px-6 py-4 whitespace-nowrap">
          <div className="print:hidden">
            <CustomerStatusSelect id={c.id} value={c.status} />
          </div>
          <span className="hidden print:inline-block font-semibold text-xs text-slate-700 dark:text-slate-300">
            {c.status === "AKTIF" ? "Aktif" : c.status === "PASIF" ? "Pasif" : c.status === "POTANSIYEL" ? "Potansiyel" : c.status}
          </span>
        </td>
        <td className="px-6 py-4 whitespace-nowrap print:hidden">
          <div className="flex items-center gap-1">
            <EditCustomerButton customer={{
              id: c.id,
              companyName: c.companyName,
              companyType: c.companyType,
              sector: c.sector,
              contactName: c.contactName,
              phone: c.phone,
              email: c.email,
              taxOffice: c.taxOffice,
              taxNumber: c.taxNumber,
              address: c.address,
              billingAddress: c.billingAddress,
              shippingAddress: c.shippingAddress,
              status: c.status,
              segment: c.segment,
              paymentTermDays: c.paymentTermDays,
              paymentTermType: c.paymentTermType as "STANDART" | "AY_SONU" | "PESIN" | "AY_HAFTA" | null,
              paymentTermDayOfMonth: c.paymentTermDayOfMonth,
              paymentTermMonths: c.paymentTermMonths,
              paymentTermWeek: c.paymentTermWeek,
              paymentTermWeekday: c.paymentTermWeekday,
              bankAccounts: c.bankAccounts,
              isExport: c.isExport,
              contacts: c.contacts,
              notes: c.notes,
            }} />
            <CariHistoryButton kind="customer" id={c.id} name={c.companyName} />
            {session.role === "ADMIN" && (
              <SoftDeleteButton id={c.id} label={c.companyName} deleteAction={softDeleteCustomer} />
            )}
          </div>
        </td>
      </tr>
    );
  };

  const renderSupplierRow = (s: (typeof suppliers)[number]) => {
    const bakiye = bakiyeler.get(s.id) ?? {};
    const seg = (s as any).segment ? supplierSegment((s as any).segment) : null;

    return (
      <tr key={s.id} className="transition-colors hover:bg-amber-200/30 dark:hover:bg-amber-400/[0.05]">
        <td className="px-6 py-4 whitespace-nowrap"><Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2 py-1 rounded-md text-xs">Tedarikçi</Badge></td>
        <td className="px-6 py-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{s.code}</td>
        <td className="px-6 py-4 max-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Link href={`/modul/crm/${s.id}`} className="group inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-amber-600 dark:text-neutral-200 dark:hover:text-amber-400 truncate min-w-0">
              <span className="truncate">{s.companyName}</span>
              <Eye className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100" />
            </Link>
            {s.companyType && (
              <span title={companyTypeLabel(s.companyType) ?? undefined} className="shrink-0">
                <Badge className="bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400 px-1.5 py-0 text-[10px]">{companyTypeShort(s.companyType)}</Badge>
              </span>
            )}
            {(s as any).contacts && (s as any).contacts.length > 0 && (
              <CustomerContactsModal customerName={s.companyName} contacts={(s as any).contacts} />
            )}
          </div>
          <div className="flex items-center gap-1 mt-0.5 min-w-0">
            {s.contactName && <span className="text-xs text-slate-400 truncate">{s.contactName}</span>}
          </div>
        </td>
        <td className="px-6 py-4 pr-6 max-w-0">
          <div className="truncate overflow-hidden text-ellipsis whitespace-nowrap">
            {seg ? <Badge className={`${seg.badge} truncate max-w-full block`}>{seg.label}</Badge> : "—"}
          </div>
        </td>
        <td className="px-6 py-4 whitespace-nowrap">
          <PaymentTermBadge
            type={(s as any).paymentTermType}
            days={s.paymentTermDays}
            dayOfMonth={(s as any).paymentTermDayOfMonth}
            monthWeekDay={{ months: s.paymentTermMonths, week: s.paymentTermWeek, weekday: s.paymentTermWeekday }}
          />
        </td>
        <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">{s._count?.orders ?? 0}</td>
        <td className="px-6 py-4 text-slate-600 dark:text-slate-300 whitespace-nowrap text-center">{fmtDate((s as any).lastOrderDate)}</td>
        <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
          {bakiyeYazi(bakiye)}
        </td>
        <td className="px-6 py-4 whitespace-nowrap">
          <div className="print:hidden">
            <SupplierStatusSelect id={s.id} value={(s as any).status} />
          </div>
          <span className="hidden print:inline-block font-semibold text-xs text-slate-700 dark:text-slate-300">
            {(s as any).status === "AKTIF" ? "Aktif" : (s as any).status === "PASIF" ? "Pasif" : (s as any).status === "POTANSIYEL" ? "Potansiyel" : (s as any).status}
          </span>
        </td>
        <td className="px-6 py-4 whitespace-nowrap print:hidden">
          <div className="flex items-center gap-1">
            <EditSupplierButton supplier={{
              id: s.id,
              companyName: s.companyName,
              companyType: s.companyType,
              code: s.code,
              contactName: s.contactName,
              phone: s.phone,
              email: s.email,
              taxOffice: s.taxOffice,
              taxNumber: s.taxNumber,
              address: s.address,
              billingAddress: s.billingAddress,
              shippingAddress: s.shippingAddress,
              segment: (s as any).segment,
              paymentTermDays: s.paymentTermDays,
              paymentTermType: (s as any).paymentTermType,
              paymentTermDayOfMonth: (s as any).paymentTermDayOfMonth,
              paymentTermMonths: s.paymentTermMonths,
              paymentTermWeek: s.paymentTermWeek,
              paymentTermWeekday: s.paymentTermWeekday,
              bankAccounts: s.bankAccounts,
              contacts: (s as any).contacts,
              notes: s.notes,
            }} />
            <CariHistoryButton kind="supplier" id={s.id} name={s.companyName} />
            {session.role === "ADMIN" && (
              <SoftDeleteButton id={s.id} label={s.companyName} deleteAction={softDeleteSupplier} />
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 md:px-8 md:py-10">
      <div className="hidden print:block mb-8 pb-4 border-b-2 border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-xl font-bold tracking-wider text-slate-900 uppercase">{companySettings.companyName}</h1>
              <p className="text-[10px] font-semibold tracking-widest text-slate-500 uppercase">İmalat & İş Yönetim Sistemi</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold text-slate-800 uppercase">CARİ RAPORU</h2>
            <p className="text-[10px] text-slate-500">Tarih: {new Date().toLocaleDateString("tr-TR")} | Saat: {new Date().toLocaleTimeString("tr-TR")}</p>
          </div>
        </div>

        <div className="mt-4 flex gap-6 text-[10px] text-slate-600">
          <div><strong>Rapor Kapsamı:</strong> {type === "tedarikci" ? "Tedarikçiler" : type === "tum" ? "Tümü (Müşteri & Tedarikçi)" : "Müşteriler"}</div>
          <div><strong>Toplam Cari Kayıt:</strong> {displayTotal}</div>
          {query && <div><strong>Filtre/Arama Terimi:</strong> "{query}"</div>}
        </div>
      </div>

      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-blue-600 dark:hover:text-blue-400 print:hidden">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-zinc-100">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">CRM — Cari Yönetimi</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {displayTotal} kayıt
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(type === "musteri" || type === "tum") && <NewCustomerForm />}
          {(type === "tedarikci" || type === "tum") && <NewSupplierForm />}
        </div>
      </header>

      <div className="mb-5 inline-flex gap-1 rounded-xl border border-slate-200 bg-slate-100/50 p-1.5 dark:border-neutral-800 dark:bg-neutral-900/50 print:hidden">
        <Link href="/modul/crm?tip=musteri" className={getTabCls(type === "musteri" || !tip, "musteri")}>Müşteri</Link>
        <Link href="/modul/crm?tip=tedarikci" className={getTabCls(type === "tedarikci", "tedarikci")}>Tedarikçi</Link>
        <Link href="/modul/crm?tip=tum" className={getTabCls(type === "tum", "tum")}>Tümü</Link>
      </div>

      <div className="mb-5 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
        <div className="w-full sm:w-auto">
          <LiveSearch defaultValue={query} />
        </div>

        <CrmExportButtons
          data={exportData}
          type={type}
          companySettings={companySettings}
        />
      </div>

      {(type === "musteri" || type === "tum" || !tip) && (
        <div className="mb-8 erp-card rounded-2xl">
          <div className="bg-slate-100 border-b border-slate-200 px-5 py-3 text-sm font-bold uppercase tracking-wider text-slate-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300 rounded-t-2xl">Müşteriler</div>
          <div className="overflow-x-auto w-full">
<table className="w-full min-w-[1240px] table-fixed text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-700 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300">
                <tr>
                  <th className="px-6 py-4 font-medium w-[100px]">Etiket</th>
                  <th className="px-6 py-4 font-medium w-[90px]">Kod</th>
                  <th className="px-6 py-4 font-medium">Firma</th>
                  <th className="relative px-6 py-4 pr-6 font-medium w-[130px] z-20 hover:z-50">
                    <span className="inline-flex items-center gap-1.5">
                      Segment
                      <SegmentInfo />
                    </span>
                  </th>
                  <th className="px-6 py-4 font-medium w-[150px]">Vade</th>
                  <th className="px-6 py-4 font-medium w-[80px] text-center">Sipariş</th>
                  <th className="px-6 py-4 font-medium w-[110px] text-center">Son Sipariş</th>
                  <th className="px-6 py-4 font-medium w-[150px]">Bakiye</th>
                  <th className="px-6 py-4 font-medium w-[130px]">Durum</th>
                  <th className="px-6 py-4 font-medium w-[124px] print:hidden">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-neutral-700">
                <CrmDraftRows kind="musteri" hasRecords={customers.length > 0} emptyText="Müşteri kaydı yok." />
                {customers.map(renderCustomerRow)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(type === "tedarikci" || type === "tum") && (
        <div className="erp-card rounded-2xl">
          <div className="bg-slate-100 border-b border-slate-200 px-5 py-3 text-sm font-bold uppercase tracking-wider text-slate-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300 rounded-t-2xl">Tedarikçiler</div>
          <h2 className="hidden print:block text-xl font-bold mb-4 mt-8">Cari Listesi - Tedarikçiler</h2>
          <div className="overflow-x-auto w-full">
<table className="w-full min-w-[1240px] table-fixed text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-700 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300">
                <tr>
                  <th className="px-6 py-4 font-medium w-[100px]">Etiket</th>
                  <th className="px-6 py-4 font-medium w-[90px]">Kod</th>
                  <th className="px-6 py-4 font-medium">Firma</th>
                  <th className="relative px-6 py-4 pr-6 font-medium w-[130px] z-20 hover:z-50">
                    <span className="inline-flex items-center gap-1.5">
                      Segment
                      <SupplierSegmentInfo />
                    </span>
                  </th>
                  <th className="px-6 py-4 font-medium w-[150px]">Vade</th>
                  <th className="px-6 py-4 font-medium w-[80px] text-center">Sipariş</th>
                  <th className="px-6 py-4 font-medium w-[110px] text-center">Son Sipariş</th>
                  <th className="px-6 py-4 font-medium w-[150px]">Bakiye</th>
                  <th className="px-6 py-4 font-medium w-[130px]">Durum</th>
                  <th className="px-6 py-4 font-medium w-[124px] print:hidden">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-neutral-700">
                <CrmDraftRows kind="tedarikci" hasRecords={suppliers.length > 0} emptyText="Tedarikçi kaydı yok." />
                {suppliers.map(renderSupplierRow)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-6 print:hidden">
        <Pagination
          page={params.page}
          limit={params.limit}
          total={totalCount}
          totalPages={Math.max(1, Math.ceil(totalCount / params.limit))}
        />
      </div>

      <div className="hidden print:grid grid-cols-3 gap-8 mt-16 text-center text-xs text-slate-600 border-t border-slate-200 pt-8">
        <div>
          <p className="font-semibold text-slate-800">Hazırlayan</p>
          <p className="mt-12 border-t border-slate-300 pt-1">İmza / Tarih</p>
        </div>
        <div>
          <p className="font-semibold text-slate-800">Kontrol Eden</p>
          <p className="mt-12 border-t border-slate-300 pt-1">İmza / Tarih</p>
        </div>
        <div>
          <p className="font-semibold text-slate-800">Onaylayan</p>
          <p className="mt-12 border-t border-slate-300 pt-1">İmza / Tarih</p>
        </div>
      </div>
    </div>
  );
}