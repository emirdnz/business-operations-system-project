import Link from "next/link";
import { ArrowLeft, Search, Receipt, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession, requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { invoiceType, invoicePaymentStatus } from "@/lib/constants";
import { faturaTipEtiketi, musteriTarafi } from "@/lib/fatura-yonu";
import { fmtMoney, moneyNum } from "@/lib/money";
import InvoiceStatusSelect from "./InvoiceStatusSelect";
import InvoiceActions from "./InvoiceActions";
import DeliveryNotesBillingPanel from "./DeliveryNotesBillingPanel";
import FormDraftRows from "@/components/FormDraftRows";
import { readExpenseAmounts } from "@/lib/export-expenses";

export const dynamic = "force-dynamic";

import { Pagination } from "@/components/Pagination";
import { parsePaginationParams, prismaSkipTake } from "@/lib/pagination";
import { fmtDate } from "@/lib/format";

export default async function FaturaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const params = parsePaginationParams(sp);
  const query = params.q ?? "";
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN", "MUHASEBE"]);

  const invoices = await prisma.invoice.findMany({
    where: {
      isDemo: scope.isDemo,
      ...(query
        ? {
            OR: [
              { invoiceNo: { contains: query } },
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
      _count: { select: { items: { where: { deletedAt: null } }, payments: { where: { deletedAt: null } } } },
    },
    ...prismaSkipTake(params)
  });

  const totalInvoices = await prisma.invoice.count({
    where: {
      isDemo: scope.isDemo,
      ...(query
        ? {
            OR: [
              { invoiceNo: { contains: query } },
              { customer: { companyName: { contains: query } } },
              { supplier: { companyName: { contains: query } } },
            ],
          }
        : {}),
    }
  });

  const billableNotes = await prisma.deliveryNote.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: "ONAYLANDI",
      invoiceId: null,
    },
    orderBy: { deliveredAt: "asc" },
    include: {
      items: true,
      order: {
        select: {
          orderNo: true,
          status: true,
          currency: true,
          partyType: true,
          customerId: true,
          supplierId: true,
          items: { select: { quantity: true, quantityDelivered: true } },
          customer: { select: { companyName: true, paymentTermDays: true } },
          supplier: { select: { companyName: true, paymentTermDays: true } },
        },
      },
    },
  });

  const billableRows = billableNotes.map((dn) => {
    const o = dn.order;
    const isCustomer = o.partyType === "MUSTERI";
    const partyName = isCustomer ? o.customer?.companyName : o.supplier?.companyName;
    const partyKey = isCustomer ? `c:${o.customerId}` : `s:${o.supplierId}`;
    const paymentTermDays =
      (isCustomer ? o.customer?.paymentTermDays : o.supplier?.paymentTermDays) ?? 30;
    const orderTotalQty = o.items.reduce((s, i) => s + i.quantity, 0);
    const orderDeliveredQty = o.items.reduce((s, i) => s + i.quantityDelivered, 0);
    return {
      id: dn.id,
      deliveryNo: dn.deliveryNo,
      orderNo: o.orderNo,
      partyName: partyName ?? "—",
      partyKey,
      deliveredAt: fmtDate(dn.deliveredAt),
      qtyTotal: dn.items.reduce((s, i) => s + i.quantityDelivered, 0),
      itemCount: dn.items.length,
      paymentTermDays,
      currency: o.currency || "TRY",
      partyType: o.partyType,
      orderTotalQty,
      orderDeliveredQty,
      orderFullyDelivered: orderDeliveredQty >= orderTotalQty - 0.0001,
      expenses: readExpenseAmounts(dn),
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-zinc-100">
            <Receipt className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Faturalar</h1>
            <p className="text-sm text-slate-500">{totalInvoices} fatura{query ? ` · "${query}" araması` : ""}</p>
          </div>
        </div>
        <Link
          href="/modul/fatura/yeni"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Yeni Fatura
        </Link>
      </header>

      <form method="get" className="mb-5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Fatura no veya cari ara..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]"
          />
        </div>
      </form>

      <DeliveryNotesBillingPanel notes={billableRows} />

      <h2 className="mb-3 text-lg font-semibold text-slate-800 dark:text-neutral-200">Kesilmiş Faturalar</h2>
      <div className="overflow-x-auto erp-card rounded-2xl">
        <table className="w-full min-w-[960px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Fatura No</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tip / Cari</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tarihler</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">Toplam</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Belge / Ödeme</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Luca</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
            </tr>
          </thead>
          <tbody>
            <FormDraftRows kind="fatura" colSpan={7} hasRecords={invoices.length > 0} emptyText="Henüz fatura kaydı yok." />
            {invoices.map((inv) => {
              const typ = { ...invoiceType(inv.type), label: faturaTipEtiketi(inv) };
              const isSales = musteriTarafi(inv);
              const party = isSales
                ? { name: inv.customer?.companyName ?? "—", code: inv.customer?.code }
                : { name: inv.supplier?.companyName ?? "—", code: inv.supplier?.code };

              return (
                <tr key={inv.id} className="group align-top transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <span className="font-mono text-xs font-medium text-slate-600 dark:text-[var(--color-text)]">{inv.invoiceNo}</span>
                    <div className="mt-1 text-[11px] text-slate-400">{inv._count.items} kalem</div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <div className="flex flex-col gap-1">
                      <Badge className={`w-fit ${typ.badge}`}>{typ.label}</Badge>
                      <p className="font-medium leading-tight text-slate-800 dark:text-[var(--color-heading)]">{party.name}</p>
                      {party.code && <span className="font-mono text-xs text-slate-400">{party.code}</span>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-xs text-slate-500 dark:border-[var(--color-panel-border)]">
                    <p><span className="text-slate-400">Tarih:</span> {fmtDate(inv.issueDate)}</p>
                    <p className="mt-1"><span className="text-slate-400">Vade:</span> {fmtDate(inv.dueDate)}</p>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-right font-semibold text-slate-700 dark:border-[var(--color-panel-border)] dark:text-[var(--color-text)]">
                    {fmtMoney(moneyNum(inv.totalAmount), inv.currency)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <div className="flex flex-col items-start gap-1.5">
                      <InvoiceStatusSelect id={inv.id} value={inv.status} />
                      <Badge className={`w-fit ${invoicePaymentStatus(inv.paymentStatus).badge}`}>
                        {invoicePaymentStatus(inv.paymentStatus).label}
                      </Badge>
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    {inv.lucaSynced ? (
                      <Badge className="bg-emerald-100 text-emerald-700">Aktarıldı</Badge>
                    ) : (
                      <Badge className="bg-slate-100 text-slate-600">Bekliyor</Badge>
                    )}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <div className="flex justify-end">
                      <InvoiceActions id={inv.id} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      
      <div className="mt-6">
        <Pagination 
          page={params.page} 
          limit={params.limit} 
          total={totalInvoices} 
          totalPages={Math.max(1, Math.ceil(totalInvoices / params.limit))} 
        />
      </div>
    </div>
  );
}
