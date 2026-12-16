import type { SessionUser } from "@/lib/auth";

export type WidgetId =
  | "machineFloor"
  | "productionPipeline"
  | "billingQueue"
  | "financeStrip"
  | "todayQueue"
  | "detailCharts";

const ROLE_WIDGETS: Record<string, WidgetId[]> = {
  ADMIN: ["machineFloor", "financeStrip", "productionPipeline", "billingQueue", "todayQueue", "detailCharts"],
  YONETIM: ["machineFloor", "financeStrip", "productionPipeline", "billingQueue", "todayQueue", "detailCharts"],
  IZLEYICI: ["machineFloor", "financeStrip", "productionPipeline", "billingQueue", "todayQueue"],
  MUHASEBE: ["financeStrip", "billingQueue", "todayQueue", "detailCharts"],
  URETIM_SEFI: ["machineFloor", "productionPipeline", "todayQueue"],
  OPERATOR: ["machineFloor", "productionPipeline", "todayQueue"],
  SATIS: ["productionPipeline", "todayQueue"],
  DEPO: ["productionPipeline", "todayQueue"],
};

const DEFAULT_WIDGETS: WidgetId[] = [
  "machineFloor",
  "financeStrip",
  "productionPipeline",
  "billingQueue",
  "todayQueue",
];

export function getWidgetsForRole(role: string): WidgetId[] {
  return ROLE_WIDGETS[role] ?? DEFAULT_WIDGETS;
}

export function shouldShowWidget(role: string, widgetId: WidgetId): boolean {
  return getWidgetsForRole(role).includes(widgetId);
}

export function shouldShowKpiPanel(session: SessionUser): boolean {
  return ["ADMIN", "YONETIM", "IZLEYICI", "MUHASEBE"].includes(session.role);
}

export function shouldShowDetailCharts(session: SessionUser): boolean {
  return shouldShowWidget(session.role, "detailCharts");
}
