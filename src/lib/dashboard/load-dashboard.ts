import { prisma } from "@/lib/prisma";
import { demoFilter, sharedScope, financialScopeWhere } from "@/lib/demo-scope";
import { getDashboardKpis } from "@/lib/dashboard-stats";
import { getProductionPipeline, getBillingQueue, getPipelineSummary } from "@/lib/dashboard-pipeline";
import { getCariSummary } from "@/lib/cari-balance";
import { getVadeSummary } from "@/lib/vade-dashboard";
import { isMachineDown, isMachineRunning, ACTIVE_WORKORDER_STATUSES } from "@/lib/machine-status";
import type { SessionUser } from "@/lib/auth";

export type MachineFloorItem = {
  id: string;
  code: string;
  name: string;
  status: string;
  running: boolean;
  down: boolean;
  activeWorkOrderNo: string | null;
  href: string;
};

export async function getMachineFloorData(isDemo: boolean): Promise<{
  machines: MachineFloorItem[];
  runningCount: number;
  downCount: number;
  total: number;
}> {
  const machines = await prisma.machine.findMany({
    where: { isDemo },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      routingSteps: {
        where: {
          status: { in: ["BEKLIYOR", "URETIMDE"] },
          workOrder: {
            status: { in: [...ACTIVE_WORKORDER_STATUSES] },
            deletedAt: null,
            order: { isDemo },
          },
        },
        select: { workOrder: { select: { workOrderNo: true } } },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
    },
  });

  const items: MachineFloorItem[] = machines.map((m) => ({
    id: m.id,
    code: m.code,
    name: m.name,
    status: m.status,
    running: isMachineRunning(m.status),
    down: isMachineDown(m.status),
    activeWorkOrderNo: m.routingSteps[0]?.workOrder?.workOrderNo ?? null,
    href: "/modul/makine-bakim",
  }));

  return {
    machines: items,
    runningCount: items.filter((m) => m.running).length,
    downCount: items.filter((m) => m.down).length,
    total: items.length,
  };
}

export async function loadDashboardData(session: SessionUser) {
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const finWhere = financialScopeWhere(session);

  const [machineFloor, pipeline, billingQueue, pipelineSummary, kpis, cari, vade] =
    await Promise.all([
      getMachineFloorData(scope.isDemo),
      getProductionPipeline(scope.isDemo),
      getBillingQueue(scope.isDemo),
      getPipelineSummary(scope.isDemo),
      getDashboardKpis(scope, shared, finWhere),
      getCariSummary(scope.isDemo),
      getVadeSummary(scope.isDemo),
    ]);

  return {
    machineFloor,
    pipeline,
    billingQueue,
    pipelineSummary,
    kpis,
    cari,
    vade,
    finWhere,
    scope,
  };
}
