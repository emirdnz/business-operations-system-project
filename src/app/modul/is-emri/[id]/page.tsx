import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { makineSecenekleri } from "@/lib/makine-demirbas";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { workOrderStatus, orderStatus } from "@/lib/constants";
import { orderPartyName } from "@/lib/order-party";
import { formatDurationMinutes } from "@/lib/duration";
import StepRow from "../StepRow";
import WorkOrderTimeline from "../WorkOrderTimeline";
import ScrapConsumptionPanel from "../ScrapConsumptionPanel";
import ReworkPanel from "../ReworkPanel";
import DelayReasonPanel from "../DelayReasonPanel";
import RevisionBanner from "@/components/RevisionBanner";
import { resolveLatestQtyRevision } from "@/lib/order-revision";

export const dynamic = "force-dynamic";

export default async function WorkOrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const scope = demoFilter(session);

  const wo = await prisma.workOrder.findFirst({
    where: { id, order: { isDemo: scope.isDemo } },
    include: {
      order: {
        include: {
          customer: { select: { companyName: true } },
          supplier: { select: { companyName: true } },
        },
      },
      bom: true,
      steps: { orderBy: { sequence: "asc" } },
    },
  });
  if (!wo) notFound();

  const [machines, employees, scrapMovements, scrapMaterials] = await Promise.all([
    prisma.machine.findMany({ where: { isDemo: scope.isDemo }, orderBy: { code: "asc" }, select: { id: true, name: true, model: true, code: true, status: true } }),
    prisma.employee.findMany({ where: { active: true, isDemo: scope.isDemo }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.stockMovement.findMany({
      where: { referenceType: "FIRE", referenceId: wo.id, deletedAt: null },
      orderBy: { date: "desc" },
      include: { material: { select: { name: true } } },
    }),
    prisma.material.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null, category: { in: ["HAMMADDE", "SARF", "YARI_MAMUL"] } },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, unit: true, currentStock: true },
    }),
  ]);

  const { hepsi: machineOpts, yeni: newMachineOpts } = makineSecenekleri(machines);
  const employeeOpts = employees.map((e) => ({ id: e.id, label: e.fullName }));
  const woStatus = workOrderStatus(wo.status);
  const oStatus = orderStatus(wo.order.status);

  const revision = resolveLatestQtyRevision(wo.order.historyJson);
  const showRevision = revision && revision.date.getTime() > wo.createdAt.getTime();

  const scrapRows = scrapMovements.map((m) => ({
    id: m.id,
    materialName: m.material.name,
    quantity: m.quantity,
    unit: m.unit,
    note: m.note,
    date: new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(m.date),
  }));
  const scrapMaterialOpts = scrapMaterials.map((m) => ({
    id: m.id,
    label: `${m.code} — ${m.name}`,
    unit: m.unit,
    currentStock: m.currentStock,
  }));

  const totalEstimatedMin = wo.steps.reduce((sum, s) => sum + (s.estimatedMinutes || 0), 0);
  const totalActualMin = wo.steps.reduce((sum, s) => sum + (s.actualMinutes || 0), 0);
  const plannedSteps = wo.steps.filter((s) => !s.isRework);
  const completedStepsCount = plannedSteps.filter((s) => s.status === "TAMAMLANDI").length;

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/modul/is-emri" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        İş Emirleri
      </Link>

      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">{wo.workOrderNo}</h1>
          <Badge className={woStatus.badge}>{woStatus.label}</Badge>
          {wo.bom && (
            <Badge className="bg-teal-50 text-teal-700 ring-teal-600/20">BOM: {wo.bom.code} - {wo.bom.productName}</Badge>
          )}
          <a
            href={`/api/work-orders/${wo.id}/print`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:bg-sky-700"
          >
            <Printer className="h-4 w-4" /> İş Emri Kağıdı (Yazdır / PDF)
          </a>
        </div>
        <p className="mt-2 text-slate-500">
          {orderPartyName(wo.order)} · Sipariş{" "}
          <span className="font-mono text-slate-600 dark:text-zinc-300">{wo.order.orderNo}</span>{" "}
          <Badge className={oStatus.badge}>{oStatus.label}</Badge>
        </p>
        {wo.notes && <p className="mt-1 whitespace-pre-line text-sm text-slate-400">{wo.notes}</p>}
      </header>

      <DelayReasonPanel
        workOrderId={wo.id}
        reason={wo.delayReason}
        note={wo.delayNote}
        updatedAt={wo.delayUpdatedAt ? wo.delayUpdatedAt.toISOString() : null}
        overdue={!!wo.plannedEnd && wo.plannedEnd < new Date() && !["TAMAMLANDI", "IPTAL"].includes(wo.status)}
      />

      {showRevision && revision && (
        <RevisionBanner
          orderNo={wo.order.orderNo}
          summary={revision.summary}
          date={revision.date}
          userName={revision.userName}
          detail="Bu iş emri revizyondan önce planlandı — adım süreleri ve üretim miktarını güncel siparişe göre kontrol edin."
          className="mb-6"
        />
      )}

      <WorkOrderTimeline
        plannedStart={wo.plannedStart}
        plannedEnd={wo.plannedEnd}
        status={wo.status}
        totalEstimatedMin={totalEstimatedMin}
        totalActualMin={totalActualMin}
        completedStepsCount={completedStepsCount}
        totalStepsCount={plannedSteps.length}
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Üretim Adımları (Routing)</h2>
          <p className="mt-1 text-sm text-slate-500">
            Makine, operatör ve süre bilgilerini girin. Teslimat tarihi sipariş/teklif aşamasında belirlenir.
          </p>
        </div>
        <p className="text-sm text-slate-500">
          Tahmini toplam:{" "}
          <span className="font-semibold text-slate-700 dark:text-zinc-200">{formatDurationMinutes(totalEstimatedMin)}</span>
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {wo.steps.map((s) => (
          <StepRow key={s.id} step={s} machines={machineOpts} employees={employeeOpts} sessionRole={session?.role} />
        ))}
        {wo.steps.length === 0 && (
          <div className="erp-card rounded-2xl px-6 py-12 text-center text-sm text-slate-400">
            Bu iş emrinde tanımlı üretim adımı yok.
          </div>
        )}
      </div>

      <ReworkPanel workOrderId={wo.id} machines={newMachineOpts} employees={employeeOpts} />

      <ScrapConsumptionPanel
        workOrderId={wo.id}
        movements={scrapRows}
        materials={scrapMaterialOpts}
      />
    </div>
  );
}
