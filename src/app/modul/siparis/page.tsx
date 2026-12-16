import Link from "next/link";
import { ArrowLeft, Search, ShoppingCart, AlertCircle, Download, User, ShieldCheck, FileText, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { Badge } from "@/components/Badge";
import { orderSource, orderPriority, orderFinStatus, ORDER_STATUS } from "@/lib/constants";
import { fmtMoney, moneyNum } from "@/lib/money";
import NewOrderForm from "./NewOrderForm";
import FormDraftRows from "@/components/FormDraftRows";
import OrderStatusSelect from "./OrderStatusSelect";
import OrderActions from "./OrderActions";
import OrderHistoryModal from "./OrderHistoryModal";
import QuickProductionWizard from "./QuickProductionWizard";
import RelatedDocsPopover from "./RelatedDocsPopover";
import OrderRevisionAlert, { type RevisionAlertData } from "./OrderRevisionAlert";
import { resolveLatestQtyRevision, resolveRevisionStage, REVISION_STAGE_LABEL } from "@/lib/order-revision";

export const dynamic = "force-dynamic";

import { fmtDate, fmtTime, toInputDate } from "@/lib/format";
import { Pagination } from "@/components/Pagination";
import { parsePaginationParams, prismaSkipTake } from "@/lib/pagination";
import { buildCariPartyList } from "@/lib/quote-party";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import { summarizeDealContacts } from "@/lib/deal-contacts";
import { ERP_FIELD } from "@/lib/ui-classes";

export default async function SiparisPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; limit?: string; status?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const params = parsePaginationParams(sp);
  const query = params.q ?? "";
  const status = sp.status ?? "";
  const from = sp.from ?? "";
  const to = sp.to ?? "";
  const { session, scope } = await requirePageAccess([
    "ADMIN",
    "YONETIM",
    "SATIS",
    "MUHASEBE",
    "URETIM_SEFI",
  ]);
  void session;

  const whereClause: any = {
    isDemo: scope.isDemo,
    ...(query
      ? {
          OR: [
            { orderNo: { contains: query } },
            { customer: { companyName: { contains: query } } },
            { supplier: { companyName: { contains: query } } },
          ],
        }
      : {}),
  };

  if (status) {
    whereClause.status = status;
  }
  if (from || to) {
    whereClause.createdAt = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to + "T23:59:59") } : {}),
    };
  }

  const [orders, totalOrders, customers, suppliers, machines, employees, boms, materials, customerPartsRaw] = await Promise.all([
    prisma.order.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { companyName: true, code: true } },
        supplier: { select: { companyName: true, code: true } },
        items: { select: { id: true, lineNo: true, description: true, productCode: true, partyProductCode: true, materialType: true, materialId: true, quantity: true, unitPrice: true, quantityDelivered: true, qcApprovedQty: true, partLength: true, processingTime: true, materialChart: true }, orderBy: { lineNo: 'asc' } },
        quote: { select: { items: { take: 1, select: { productCode: true } } } },
        dealContacts: {
          include: { customerContact: { select: { name: true, title: true } } },
        },
        attachments: true,
        _count: { select: { items: true } },
        workOrders: { where: { deletedAt: null, status: { not: "IPTAL" } }, select: { id: true, workOrderNo: true, createdAt: true, producedQty: true } },
        qualityChecks: { select: { id: true, qualityNo: true, date: true } },
        boms: { where: { deletedAt: null }, select: { id: true, code: true, productName: true } },
        deliveryNotes: { where: { deletedAt: null, status: { not: "IPTAL" } }, select: { id: true, deliveryNo: true, invoiceId: true, deliveredAt: true } },
        invoices: { where: { deletedAt: null }, select: { id: true, invoiceNo: true, status: true } },
      },
      ...prismaSkipTake(params),
    } as any) as any,
    prisma.order.count({ where: whereClause }),
    prisma.customer.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null, status: { not: "KAYBEDILMIS" } },
      orderBy: { companyName: "asc" },
      select: { id: true, code: true, companyName: true, contactName: true, contacts: { select: { id: true, name: true, title: true, isDefault: true } } },
    }),
    prisma.supplier.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: { id: true, code: true, companyName: true, contactName: true, contacts: { select: { id: true, name: true, title: true, isDefault: true } } },
    }),
    prisma.machine.findMany({
      where: { isDemo: scope.isDemo, status: { notIn: ["PASIF", "HURDA", "SATILDI"] } },
      orderBy: { code: "asc" },
      select: { id: true, name: true, model: true, code: true },
    }),
    prisma.employee.findMany({
      where: { active: true, isDemo: scope.isDemo },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
    prisma.bom.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { productName: "asc" },
      select: { id: true, code: true, productName: true, orderId: true },
    }),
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
      },
    }),
    prisma.customerPart.findMany({
      where: { material: { isDemo: scope.isDemo, deletedAt: null } },
      select: { customerId: true, supplierId: true, materialId: true, customerPartCode: true },
    }),
  ]);

  const productStockOpts = materials.map((m) => ({
    id: m.id,
    code: m.code,
    partyProductCode: m.partyProductCode || "",
    name: m.name,
    unit: m.unit,
    currentStock: m.currentStock,
    rawMaterial: m.rawMaterial,
    label: `${m.code} — ${m.name}${
      m.rawMaterial
        ? ` · ${MATERIAL_TYPES.find((t) => t.value === m.rawMaterial)?.label ?? m.rawMaterial}`
        : ""
    } (${m.currentStock} ${m.unit})`,
  }));

  const customerParts = customerPartsRaw.flatMap((p) => {
    const partyId = p.customerId ?? p.supplierId;
    return partyId
      ? [{ partyId, materialId: p.materialId, customerPartCode: p.customerPartCode }]
      : [];
  });

  const cariParties = buildCariPartyList(customers, suppliers);

  const revisionAlerts: Record<string, RevisionAlertData> = {};
  for (const o of orders as any[]) {
    const revision = resolveLatestQtyRevision(o.historyJson);
    if (!revision) continue;

    const stage = resolveRevisionStage(revision.date, {
      workOrderDates: (o.workOrders ?? []).map((w: any) => w.createdAt),
      qualityCheckDates: (o.qualityChecks ?? []).map((q: any) => q.date),
      deliveryDates: (o.deliveryNotes ?? []).map((d: any) => d.deliveredAt),
    });

    const after = (d: any) => new Date(d).getTime() > revision.date.getTime();
    revisionAlerts[o.id] = {
      stage,
      stageLabel: REVISION_STAGE_LABEL[stage],
      dateLabel: fmtDate(revision.date),
      userName: revision.userName,
      changes: revision.qtyChanges,
      totals: {
        ordered: o.items.reduce((s: number, i: any) => s + (i.quantity || 0), 0),
        produced: (o.workOrders ?? []).reduce((s: number, w: any) => s + (w.producedQty || 0), 0),
        qcApproved: o.items.reduce((s: number, i: any) => s + (i.qcApprovedQty || 0), 0),
        delivered: o.items.reduce((s: number, i: any) => s + (i.quantityDelivered || 0), 0),
      },
      newDocs: {
        workOrders: (o.workOrders ?? []).filter((w: any) => after(w.createdAt)).map((w: any) => w.workOrderNo),
        qualityChecks: (o.qualityChecks ?? []).filter((q: any) => after(q.date) && q.qualityNo).map((q: any) => q.qualityNo),
        deliveryNotes: (o.deliveryNotes ?? []).filter((d: any) => after(d.deliveredAt)).map((d: any) => d.deliveryNo),
      },
    };
  }

  const machineOpts = machines.map((m) => ({ id: m.id, label: `${m.name} ${m.model}`.trim() }));
  const employeeOpts = employees.map((e) => ({ id: e.id, label: e.fullName }));
  const bomOpts = boms.map((b) => ({ id: b.id, label: `${b.productName} (${b.code})`, orderId: b.orderId }));

  const orderRows = orders.map((o: any) => ({
    id: o.id,
    orderNo: o.orderNo,
    partyType: o.partyType,
    customerId: o.customerId,
    supplierId: o.supplierId,
    dealContacts: o.dealContacts.map((dc: any) => ({
      customerContactId: dc.customerContactId,
      freeTextName: dc.freeTextName,
      isPrimary: dc.isPrimary,
      customerContact: dc.customerContact,
    })),
    status: o.status,
    source: o.source,
    priority: o.priority,
    currency: o.currency,
    financialStatus: o.financialStatus,
    totalAmount: moneyNum(o.totalAmount),
    dueDate: toInputDate(o.dueDate),
    notes: o.notes ?? "",
    noteTags: o.noteTags ?? [],
    description: o.items[0]?.description ?? "",
    quantity: o.items[0]?.quantity ?? 1,
    unitPrice: moneyNum(o.items[0]?.unitPrice ?? 0),
    items: o.items.map((it: any) => ({
      id: it.id,
      lineNo: it.lineNo != null ? Number(it.lineNo) : undefined,
      description: it.description,
      productCode: it.productCode || "",
      partyProductCode: it.partyProductCode || "",
      materialType: it.materialType || "OTOMAT",
      materialId: it.materialId || "",
      quantity: it.quantity,
      unitPrice: moneyNum(it.unitPrice),
      partLength: it.partLength != null ? Number(it.partLength) : undefined,
      processingTime: it.processingTime != null ? Number(it.processingTime) : undefined,
      materialChart: it.materialChart != null ? Number(it.materialChart) : undefined,
    })),
    productCode: o.quote?.items?.[0]?.productCode || o.items[0]?.description || "",
    createdAt: o.createdAt.toISOString(),
    attachments: o.attachments.map((a: any) => ({ id: a.id, fileName: a.fileName, filePath: a.filePath })),
    historyJson: o.historyJson,
    deliveryNo: o.deliveryNo,
    qualityChecks: o.qualityChecks
  }));

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-zinc-100">
            <ShoppingCart className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Siparişler</h1>
            <p className="text-sm text-slate-500">{totalOrders} sipariş{query ? ` · "${query}" araması` : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={`/api/reports/export?report=siparis&format=xlsx${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}${status ? `&status=${status}` : ""}${query ? `&q=${query}` : ""}`}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-emerald-500/10 px-4 text-sm font-medium text-emerald-600 transition hover:bg-emerald-500/20 dark:bg-emerald-500/20 dark:text-emerald-400 dark:hover:bg-emerald-500/30"
          >
            <Download className="h-4 w-4" />
            Excel İndir
          </a>
          <NewOrderForm parties={cariParties} productStocks={productStockOpts} customerParts={customerParts} />
        </div>
      </header>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 dark:border-white/10">
        <div className="flex items-center gap-6">
          <Link href="/modul/siparis" className={`text-sm font-medium transition ${!status ? 'text-sky-600 border-b-2 border-sky-600 pb-4 -mb-4' : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'}`}>Tümü</Link>
          <Link href="/modul/siparis?status=ALINDI" className={`text-sm font-medium transition ${status === 'ALINDI' ? 'text-sky-600 border-b-2 border-sky-600 pb-4 -mb-4' : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'}`}>Bekleyen</Link>
          <Link href="/modul/siparis?status=URETIMDE" className={`text-sm font-medium transition ${status === 'URETIMDE' ? 'text-sky-600 border-b-2 border-sky-600 pb-4 -mb-4' : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'}`}>Üretimde</Link>
          <Link href="/modul/siparis?status=TESLIM" className={`text-sm font-medium transition ${status === 'TESLIM' ? 'text-sky-600 border-b-2 border-sky-600 pb-4 -mb-4' : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'}`}>Sevk Edilen</Link>
        </div>
      </div>

      <form method="get" className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Sipariş no veya müşteri ara..."
            className={`${ERP_FIELD} py-2 pl-9 pr-3 text-slate-700 dark:text-[var(--color-text)]`}
          />
        </div>
        <select
          name="status"
          defaultValue={status}
          className={`${ERP_FIELD} w-full sm:max-w-[150px] py-2 pl-3 pr-8 text-slate-700 dark:text-[var(--color-text)]`}
        >
          <option value="">Tüm Durumlar</option>
          {ORDER_STATUS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="date"
            name="from"
            defaultValue={from}
            className={`${ERP_FIELD} w-full sm:w-[130px] py-2 px-3 text-slate-700 dark:text-[var(--color-text)]`}
            title="Başlangıç Tarihi"
          />
          <span className="text-slate-400">-</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            className={`${ERP_FIELD} w-full sm:w-[130px] py-2 px-3 text-slate-700 dark:text-[var(--color-text)]`}
            title="Bitiş Tarihi"
          />
        </div>
        <button type="submit" className="erp-btn-primary whitespace-nowrap">
          Filtrele
        </button>
      </form>

      <div className="overflow-x-auto erp-card rounded-2xl min-h-[400px] pb-24">
        <table className="erp-data-table erp-dense w-full min-w-[960px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-white/[0.07] dark:text-zinc-200">
            <tr>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Sipariş No</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Taraf</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Kalem</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Kaynak / Öncelik</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Tutar</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Tarihler</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">Durum</th>
              <th className="whitespace-nowrap border-b-2 border-slate-300 !text-center font-semibold dark:border-white/20">İşlem</th>
            </tr>
          </thead>
          <tbody>
            <FormDraftRows kind="siparis" colSpan={8} hasRecords={orders.length > 0} emptyText="Henüz sipariş yok." />
            {orders.map((o: any, idx: number) => {
              const src = orderSource(o.source);
              const pri = orderPriority(o.priority);
              const party =
                o.partyType === "TEDARIKCI"
                  ? { name: o.supplier?.companyName ?? "—", code: o.supplier?.code, tag: "Tedarikçi", tagCls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" }
                  : { name: o.customer?.companyName ?? "—", code: o.customer?.code, tag: "Müşteri", tagCls: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" };
              return (
                <tr key={o.id} className="group align-middle transition hover:bg-sky-50/70 dark:hover:bg-white/[0.06]">
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <div className="flex items-center justify-center gap-2">
                        <span className="font-mono text-[13px] font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">{o.orderNo}</span>
                        <OrderHistoryModal
                          historyJson={o.historyJson ?? "[]"}
                          orderNo={o.orderNo}
                          deliveryNo={o.deliveryNo}
                          qualityNo={o.qualityChecks?.[0]?.qualityNo}
                        />
                      </div>
                      <RelatedDocsPopover
                        orderNo={o.orderNo}
                        docs={{
                          workOrders: o.workOrders ?? [],
                          qualityChecks: o.qualityChecks ?? [],
                          boms: o.boms ?? [],
                          deliveryNotes: o.deliveryNotes ?? [],
                          invoices: o.invoices ?? [],
                        }}
                      />
                      {o.quoteNo && (
                        <Link
                          href={`/modul/teklif?q=${o.quoteNo}`}
                          className="mt-1 inline-flex w-fit items-center justify-center gap-1 rounded bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-400 transition whitespace-nowrap"
                        >
                          Kaynak Teklif: {o.quoteNo}
                        </Link>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex flex-col items-center justify-center">
                      <p className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap truncate max-w-[220px]" title={party.name}>
                        {party.name}
                      </p>
                      <div className="flex items-center justify-center gap-1.5 mt-1">
                        <Badge className={`w-fit text-[9px] px-1 py-0 leading-tight ${party.tagCls}`}>{party.tag}</Badge>
                        {party.code && <span className="font-mono text-[11px] leading-tight text-slate-500 dark:text-zinc-400">{party.code}</span>}
                      </div>
                      {(() => {
                        const { primary, additional } = summarizeDealContacts(o.dealContacts);
                        if (!primary && additional.length === 0) return null;
                        return (
                          <div className="flex flex-col items-center gap-0.5 mt-0.5">
                            {primary && (
                              <div className="flex items-center justify-center gap-1">
                                <User className="h-3.5 w-3.5 text-slate-400" />
                                <span className="text-[11px] leading-tight text-slate-500 dark:text-zinc-400 truncate max-w-[150px]">{primary}</span>
                              </div>
                            )}
                            {additional.length > 0 && (
                              <span className="text-[10px] leading-tight text-slate-500/90 dark:text-zinc-400/80 truncate max-w-[170px]">
                                Ayrıca: {additional.join(", ")}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle font-semibold text-slate-700 dark:border-white/[0.08] dark:text-zinc-200">
                    {o._count.items}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <Badge className={src.badge}>{src.label}</Badge>
                      {o.priority === "ACIL" ? (
                        <Badge className={pri.badge}>{pri.label}</Badge>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-zinc-400">{pri.label}</span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <p className="font-semibold text-[13px] leading-tight text-slate-900 dark:text-zinc-100">{fmtMoney(o.totalAmount, o.currency)}</p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <p className="text-[12px] font-medium leading-tight text-slate-800 dark:text-zinc-100">Oluş: {fmtDate(o.createdAt)}</p>
                      {(o as any).leadTimeDays ? (
                        <p className="text-[11px] font-medium leading-tight mt-0.5 text-indigo-500/70 dark:text-indigo-400/70">
                          Termin: {(o as any).leadTimeDays} Gün
                        </p>
                      ) : null}
                      <p className={`text-[11px] font-medium leading-tight mt-0.5 ${!o.dueDate ? 'text-slate-400' : 'text-slate-700 dark:text-zinc-300'}`}>
                        Hedef Tarih: {o.dueDate ? fmtDate(o.dueDate) : "—"}
                      </p>
                      {revisionAlerts[o.id] && (
                        <div className="mt-1.5">
                          <OrderRevisionAlert orderNo={o.orderNo} data={revisionAlerts[o.id]} />
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <OrderStatusSelect id={o.id} value={o.status} />
                      {o.status === "IPTAL" && o.cancellationReason && (
                        <div className="mt-1 w-full max-w-[150px] px-2 py-1.5 rounded-md bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 text-left" title={o.cancellationReason}>
                          <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-400 mb-0.5">
                            İptal Sebebi:
                          </p>
                          <p className="text-[10px] text-rose-600/90 dark:text-rose-300/80 leading-snug line-clamp-2">
                            {o.cancellationReason}
                          </p>
                        </div>
                      )}
                      {o.status === "ALINDI" && (
                        <QuickProductionWizard
                          orderId={o.id}
                          orderNo={o.orderNo}
                          orderItems={orderRows[idx].items}
                          boms={bomOpts}
                          machines={machineOpts}
                          employees={employeeOpts}
                        />
                      )}
                      {o.status === "URETIMDE" && o.workOrders && o.workOrders.length > 0 && (
                        <div className="mt-2 flex flex-col gap-1 w-full max-w-[140px]">
                          <span className="text-[10px] font-medium text-slate-400 dark:text-zinc-500 text-left">İş Emirleri:</span>
                          {o.workOrders.slice(0, 2).map((wo: any) => (
                            <Link 
                              key={wo.id}
                              href={`/modul/is-emri`} 
                              className="inline-flex items-center gap-1.5 rounded border border-indigo-100 bg-indigo-50/50 px-2 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900/30 dark:bg-indigo-900/20 dark:text-indigo-400 dark:hover:bg-indigo-900/40"
                              title={`${wo.workOrderNo} numaralı iş emrine git`}
                            >
                              <div className="flex items-center justify-center h-4 w-4 rounded-full bg-indigo-100 dark:bg-indigo-900/50">
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/></svg>
                              </div>
                              {wo.workOrderNo}
                            </Link>
                          ))}
                          {o.workOrders.length > 2 && (
                            <Link 
                              href={`/modul/is-emri?q=${o.orderNo}`}
                              className="text-[10px] font-medium text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300 mt-0.5 text-center transition-colors"
                            >
                              +{o.workOrders.length - 2} iş emri daha
                            </Link>
                          )}
                        </div>
                      )}
                      {o.status === "KALITE" && (
                        <div className="mt-2 flex flex-col gap-1 w-full max-w-[140px]">
                          <span className="text-[10px] font-medium text-amber-500 dark:text-amber-500 text-left">Kalite Bekleniyor:</span>
                          <Link 
                            href={`/modul/kalite`} 
                            className="inline-flex items-center gap-1.5 rounded border border-amber-100 bg-amber-50/50 px-2 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 dark:border-amber-900/30 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/40"
                          >
                            <div className="flex items-center justify-center h-4 w-4 rounded-full bg-amber-100 dark:bg-amber-900/50">
                              <ShieldCheck className="h-2.5 w-2.5" />
                            </div>
                            Kaliteye Git
                          </Link>
                        </div>
                      )}
                      {(o.status === "SEVK_BEKLIYOR" || o.status === "KISMI_TESLIM") && (
                        <div className="mt-2 flex flex-col gap-1 w-full max-w-[140px]">
                          <span className="text-[10px] font-medium text-sky-500 dark:text-sky-400 text-left">Sevk Bekliyor:</span>
                          <Link 
                            href={`/modul/teslimat`} 
                            className="inline-flex items-center gap-1.5 rounded border border-sky-100 bg-sky-50/50 px-2 py-1 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-100 dark:border-sky-900/30 dark:bg-sky-900/20 dark:text-sky-400 dark:hover:bg-sky-900/40"
                          >
                            <div className="flex items-center justify-center h-4 w-4 rounded-full bg-sky-100 dark:bg-sky-900/50">
                              <Truck className="h-2.5 w-2.5" />
                            </div>
                            Teslimata Git
                          </Link>
                        </div>
                      )}
                      {o.financialStatus === "BEKLIYOR" && o.status === "TESLIM" && (
                        <Link
                          href="/modul/fatura"
                          className="flex items-center justify-center gap-1.5 mt-1 rounded bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-900/20 dark:text-rose-400 dark:hover:bg-rose-900/30"
                        >
                          <AlertCircle className="h-3.5 w-3.5" />
                          Fatura Bekliyor
                        </Link>
                      )}
                      {o.financialStatus === "BEKLIYOR" && o.status === "KISMI_TESLIM" && (() => {
                        const totalQty = orderRows[idx].items.reduce((s: number, it: any) => s + (it.quantity || 0), 0);
                        const deliveredQty = o.items.reduce((s: number, it: any) => s + (it.quantityDelivered || 0), 0);
                        const remainingQty = Math.max(0, totalQty - deliveredQty);
                        return (
                          <div className="mt-1 w-full max-w-[170px] rounded-md border border-cyan-200 bg-cyan-50 px-2 py-1.5 text-left dark:border-cyan-900/40 dark:bg-cyan-950/30">
                            <p className="text-[10px] font-semibold leading-snug text-cyan-800 dark:text-cyan-300">
                              Kısmi teslimat ({deliveredQty.toLocaleString("tr-TR")} / {totalQty.toLocaleString("tr-TR")})
                            </p>
                            <p className="mt-0.5 text-[10px] leading-snug text-cyan-700/90 dark:text-cyan-400/80">
                              Kalan {remainingQty.toLocaleString("tr-TR")} adet sevk edilmedi. Tam teslim sonrası fatura önerilir.
                            </p>
                            <Link
                              href="/modul/fatura"
                              className="mt-1 inline-block rounded bg-cyan-600 px-1.5 py-0.5 text-[10px] font-semibold text-white transition hover:bg-cyan-700"
                            >
                              Yine de fatura kes
                            </Link>
                          </div>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-200 text-center align-middle dark:border-white/[0.08]">
                    <div className="flex items-center justify-center">
                      <OrderActions 
                        order={orderRows[idx]} 
                        parties={cariParties}
                        productStocks={productStockOpts}
                        customerParts={customerParts}
                        machines={machineOpts} 
                        employees={employeeOpts} 
                        boms={bomOpts}
                        isAdmin={session?.role === "ADMIN"}
                      />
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
          total={totalOrders} 
          totalPages={Math.max(1, Math.ceil(totalOrders / params.limit))} 
        />
      </div>
    </div>
  );
}
