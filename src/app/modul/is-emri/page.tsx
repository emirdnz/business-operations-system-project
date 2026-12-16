import Link from "next/link";
import { ArrowLeft, ClipboardList, ChevronRight, Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { makineSecenekleri } from "@/lib/makine-demirbas";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import NewWorkOrderForm from "./NewWorkOrderForm";
import FormDraftRows from "@/components/FormDraftRows";
import WorkOrderStatusSelect from "./WorkOrderStatusSelect";
import StepProgressBar from "./StepProgressBar";
import CancelWorkOrderButton from "./CancelWorkOrderButton";
import DeleteAllWorkOrdersButton from "./DeleteAllWorkOrdersButton";
import ManageProductionButton from "./ManageProductionButton";
import WorkOrderActionMenu from "./WorkOrderActionMenu";
import WorkOrderSearch from "./WorkOrderSearch";
import PendingApprovalPanel from "./PendingApprovalPanel";
import RevisionBanner from "@/components/RevisionBanner";
import { resolveLatestQtyRevision } from "@/lib/order-revision";
import { PRODUCTION_ROLES } from "@/lib/roles";
import { PackageOpen, ChevronDown, MapPin } from "lucide-react";
import React from "react";

export const dynamic = "force-dynamic";

import { Pagination } from "@/components/Pagination";
import { parsePaginationParams, prismaSkipTake } from "@/lib/pagination";
import { fmtDate } from "@/lib/format";

export default async function IsEmriPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const params = parsePaginationParams(sp);
  const query = params.q ?? "";
  const session = await getSession();
  const scope = demoFilter(session);
  const whereClause: any = {
    deletedAt: null,
    order: { isDemo: scope.isDemo }
  };

  if (query) {
    whereClause.OR = [
      { workOrderNo: { contains: query } },
      { order: { orderNo: { contains: query } } },
      { order: { customer: { companyName: { contains: query } } } }
    ];
  }

  const [workOrders, totalWorkOrders, orders, machines, employees, pendingApprovalSteps] = await Promise.all([
    prisma.workOrder.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          include: {
            customer: { select: { companyName: true } },
            supplier: { select: { companyName: true } },
          },
        },
        bom: { select: { code: true, productName: true } },
        orderItem: { select: { quantity: true, description: true } },
        steps: {
          orderBy: { sequence: "asc" },
          include: { machine: { select: { name: true, model: true } } },
        },
      },
      ...prismaSkipTake(params)
    }),
    prisma.workOrder.count({ where: whereClause }),
    prisma.order.findMany({
      where: { 
        status: { notIn: ["TESLIM", "IPTAL"] }, 
        isDemo: scope.isDemo,
        workOrders: { none: { deletedAt: null, status: { not: "IPTAL" } } }
      },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
      },
    }),
    prisma.machine.findMany({
      where: { isDemo: scope.isDemo, status: { notIn: ["HURDA", "SATILDI"] } },
      orderBy: { code: "asc" },
      select: { id: true, name: true, model: true, code: true, status: true },
    }),
    prisma.employee.findMany({
      where: { active: true, isDemo: scope.isDemo },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
    prisma.routingStep.findMany({
      where: {
        status: "ONAY_BEKLIYOR",
        workOrder: { deletedAt: null, order: { isDemo: scope.isDemo } },
      },
      orderBy: { createdAt: "asc" },
      include: {
        workOrder: { select: { workOrderNo: true, order: { select: { orderNo: true } } } },
      },
    }),
  ]);

  const { hepsi: machineOpts, yeni: newMachineOpts } = makineSecenekleri(machines);
  const employeeOpts = employees.map((e) => ({ id: e.id, label: e.fullName }));

  const orderOpts = orders.map((o) => ({
    id: o.id,
    orderNo: o.orderNo,
    customer: o.customer?.companyName ?? o.supplier?.companyName ?? "—",
  }));

  return (
    <div className="mx-auto max-w-[98%] px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-zinc-100">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">İş Emirleri</h1>
            <p className="text-sm text-slate-500">{totalWorkOrders} iş emri{query ? ` · "${query}" araması` : ""} · Torna → Freze → Kalite → Paketleme</p>
          </div>
        </div>
        <NewWorkOrderForm orders={orderOpts} machines={newMachineOpts} employees={employeeOpts} />
      </header>

      <WorkOrderSearch />

      {session?.role && (PRODUCTION_ROLES as readonly string[]).includes(session.role) && (
        <PendingApprovalPanel
          steps={pendingApprovalSteps.map((s) => ({
            id: s.id,
            name: s.name,
            workOrderNo: s.workOrder.workOrderNo,
            orderNo: s.workOrder.order.orderNo,
            estimatedMinutes: s.estimatedMinutes,
            actualMinutes: s.actualMinutes,
            delayReason: s.delayReason,
          }))}
        />
      )}

      <FormDraftRows kind="isEmri" as="liste" />

      <div className="space-y-4">
        {workOrders.length === 0 ? (
           <div className="rounded-2xl erp-card p-12 text-center">
             <p className="text-slate-500 dark:text-[var(--color-text-muted)]">Henüz iş emri yok. Bir siparişten oluşturun veya aramanızı değiştirin.</p>
           </div>
        ) : (
          (() => {
            const grouped = workOrders.reduce((acc, wo) => {
              const oId = wo.order.id;
              if (!acc[oId]) acc[oId] = { order: wo.order, items: [] };
              acc[oId].items.push(wo);
              return acc;
            }, {} as Record<string, { order: any, items: typeof workOrders }>);

            return Object.values(grouped).map(group => {
              const party = group.order.customer?.companyName ?? group.order.supplier?.companyName ?? "Bilinmiyor";
              const earliestWo = group.items.reduce<Date | null>(
                (min, wo) => (!min || wo.createdAt < min ? wo.createdAt : min),
                null,
              );
              const revision = resolveLatestQtyRevision(group.order.historyJson, null);
              const showRevision = revision && earliestWo && revision.date.getTime() > earliestWo.getTime();
              return (
                <details key={group.order.id} className="group rounded-xl erp-card open:bg-[var(--color-input)]/40 transition-all">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4 outline-none transition-colors hover:bg-[var(--color-input)]/50">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400">
                        <PackageOpen className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-800 dark:text-[var(--color-heading)]">Sipariş: {group.order.orderNo}</h3>
                        <p className="truncate text-xs font-medium text-slate-500 dark:text-[var(--color-text-muted)]">{party}</p>
                      </div>
                      <span className="ml-1 shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[var(--color-inset)] dark:text-[var(--color-text)]">
                        {group.items.length} İş Emri
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={`/api/work-orders/order/${group.order.id}/print`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Bu siparişteki tüm iş emirlerini yazdır"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-sky-500/40 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Tümünü Yazdır
                      </a>
                      {session?.role && session.role.toUpperCase() === "ADMIN" && (
                        <DeleteAllWorkOrdersButton orderId={group.order.id} workOrderCount={group.items.length} />
                      )}
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-transform duration-200 group-open:rotate-180 dark:bg-[var(--color-inset)] dark:text-[var(--color-text-muted)]">
                        <ChevronDown className="h-4 w-4" />
                      </div>
                    </div>
                  </summary>

                  <div className="overflow-x-auto border-t border-[var(--color-panel-border)] p-4">
                    {showRevision && revision && (
                      <RevisionBanner
                        orderNo={group.order.orderNo}
                        summary={revision.summary}
                        date={revision.date}
                        userName={revision.userName}
                        detail="Bu siparişin iş emirleri revizyondan önce planlandı — üretim miktarlarını ve rotayı kontrol edin."
                        className="mb-4"
                      />
                    )}
                    <table className="erp-table min-w-[800px]">
                      <thead>
                        <tr>
                          <th>İş Emri No</th>
                          <th>Ürün (BOM)</th>
                          <th>Oluşturma</th>
                          <th>Termin</th>
                          <th className="text-right">Hedef</th>
                          <th className="text-right">Gerçekleşen</th>
                          <th>Adım İlerleme</th>
                          <th>Durum</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map(wo => {
                          const isCanceled = wo.status === "IPTAL";
                          return (
                          <tr key={wo.id} className={isCanceled ? "opacity-60 bg-red-50/40 dark:bg-red-950/20" : ""}>
                            <td className={`font-mono text-xs font-semibold ${isCanceled ? "text-red-800 line-through dark:text-red-400" : "text-slate-800 dark:text-[var(--color-heading)]"}`}>
                              {wo.workOrderNo}
                              {wo.bom && (
                                <div className="mt-1 flex w-max items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-600 dark:bg-teal-950/30 dark:text-teal-400">
                                  <Printer className="h-3 w-3" />
                                  BOM: {wo.bom.code}
                                </div>
                              )}
                            </td>
                            <td>
                              <p className="text-xs font-medium text-slate-700 dark:text-[var(--color-text)]">{wo.bom?.productName || "Bilinmiyor"}</p>
                            </td>
                            <td className="text-slate-500 dark:text-[var(--color-text-muted)]">{fmtDate(wo.createdAt)}</td>
                            <td className="text-slate-500 dark:text-[var(--color-text-muted)]">{fmtDate(wo.order.dueDate)}</td>
                            <td className="text-right tabular-nums text-slate-600 dark:text-[var(--color-text)]">
                              {wo.orderItem?.quantity ?? "—"}
                            </td>
                            <td className="text-right tabular-nums">
                              {(() => {
                                const hedef = wo.orderItem?.quantity ?? 0;
                                const uretilen = wo.producedQty ?? 0;
                                const tamam = hedef > 0 && uretilen >= hedef;
                                const renk = uretilen === 0
                                  ? "text-slate-400 dark:text-zinc-500"
                                  : tamam
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-amber-600 dark:text-amber-400";
                                return (
                                  <>
                                    <span className={`font-semibold ${renk}`}>{uretilen}</span>
                                    {wo.scrapQty > 0 && (
                                      <span className="block text-[10px] leading-tight text-rose-500 dark:text-rose-400">
                                        {wo.scrapQty} fire
                                      </span>
                                    )}
                                  </>
                                );
                              })()}
                            </td>
                            <td className="min-w-[180px]">
                              <StepProgressBar steps={wo.steps} />
                              {(() => {
                                if (wo.status === "TAMAMLANDI" || wo.status === "IPTAL") return null;
                                const active =
                                  wo.steps.find((s: any) => s.status === "URETIMDE") ??
                                  wo.steps.find((s: any) => s.status === "ONAY_BEKLIYOR") ??
                                  wo.steps.find((s: any) => s.status === "BEKLIYOR");
                                if (!active) return null;
                                const station = active.machine
                                  ? `${active.machine.name} ${active.machine.model ?? ""}`.trim()
                                  : active.name;
                                const running = active.status === "URETIMDE";
                                return (
                                  <p className="mt-1 flex items-center gap-1 text-[11px] leading-tight text-slate-500 dark:text-zinc-400">
                                    <MapPin className={`h-3 w-3 shrink-0 ${running ? "text-sky-500" : "text-slate-400"}`} />
                                    <span className="truncate">
                                      {running ? "Şu an: " : "Sırada: "}
                                      <span className="font-semibold text-slate-700 dark:text-zinc-200">{station}</span>
                                      {active.isRework && " (düzeltme)"}
                                    </span>
                                  </p>
                                );
                              })()}
                            </td>
                            <td>
                              <WorkOrderStatusSelect id={wo.id} value={wo.status} />
                            </td>
                            <td className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <WorkOrderActionMenu
                                  workOrder={{
                                    id: wo.id,
                                    workOrderNo: wo.workOrderNo,
                                    order: { orderNo: wo.order.orderNo },
                                    steps: wo.steps,
                                  }}
                                  machineOpts={machineOpts}
                                  employeeOpts={employeeOpts}
                                  sessionRole={session?.role}
                                />
                              </div>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </details>
              );
            });
          })()
        )}
      </div>
      
      <div className="mt-6">
        <Pagination 
          page={params.page} 
          limit={params.limit} 
          total={totalWorkOrders} 
          totalPages={Math.max(1, Math.ceil(totalWorkOrders / params.limit))} 
        />
      </div>
    </div>
  );
}
