import type { LucideIcon } from "lucide-react";
import { Package, Cog, ShieldCheck, Truck, CheckCircle2 } from "lucide-react";

export const PRODUCTION_STAGES = [
  {
    key: "ALINDI",
    label: "Sipariş Alındı",
    color: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400",
    border: "border-sky-200 dark:border-sky-900/50",
    icon: Package,
  },
  {
    key: "URETIMDE",
    label: "Üretimde",
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    border: "border-amber-200 dark:border-amber-900/50",
    icon: Cog,
  },
  {
    key: "KALITE",
    label: "Kalite Kontrol",
    color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
    border: "border-indigo-200 dark:border-indigo-900/50",
    icon: ShieldCheck,
  },
  {
    key: "KISMI_TESLIM",
    label: "Kısmi Teslim",
    color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
    border: "border-cyan-200 dark:border-cyan-900/50",
    icon: Truck,
  },
  {
    key: "SEVK_BEKLIYOR",
    label: "Sevk Bekliyor",
    color: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
    border: "border-teal-200 dark:border-teal-900/50",
    icon: Truck,
  },
  {
    key: "TAMAMLANDI",
    label: "Tamamlandı / Teslim",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-900/50",
    icon: CheckCircle2,
  },
] as const;

export type ProductionStageKey = (typeof PRODUCTION_STAGES)[number]["key"];

export interface UretimTakipOrder {
  id: string;
  orderNo: string;
  status: string;
  priority: string;
  dueDate: string | null;
  createdAt: string;
  partyName: string;
  itemCount: number;
  firstItemDescription: string | null;
  workOrderTotal: number;
  workOrderCompleted: number;
  workOrderInProgress: number;
  hasBom: boolean;
  qualityPassed: boolean;
  qualityCount: number;
}

export interface UretimTakipDetailItem {
  id: string;
  lineNo: number | null;
  description: string;
  productCode: string | null;
  partyProductCode: string | null;
  quantity: number;
  partLengthMm: number | null;
  materialType: string | null;
  qcApprovedQty: number;
  quantityDelivered: number;
  hasDrawing: boolean;
}

export interface UretimTakipDetailWorkOrder {
  id: string;
  workOrderNo: string;
  status: string;
  producedQty: number;
  scrapQty: number;
}

export interface UretimTakipDetail {
  id: string;
  orderNo: string;
  status: string;
  priority: string;
  dueDate: string | null;
  notes: string | null;
  quoteNo: string | null;
  customerAgreementNo: string | null;
  party: {
    name: string;
    type: string;
    phone: string | null;
    email: string | null;
    contactName: string | null;
  };
  items: UretimTakipDetailItem[];
  workOrders: UretimTakipDetailWorkOrder[];
  qualityChecks: { id: string; result: string; approvedQty: number | null; inspector: string | null; date: string }[];
}

export interface StageAction {
  status: string;
  label: string;
  blockedReason: string | null;
}

const NEXT_STAGE: Record<string, { status: string; label: string }> = {
  ALINDI: { status: "URETIMDE", label: "Üretime Al" },
  URETIMDE: { status: "KALITE", label: "Kaliteye Gönder" },
  KALITE: { status: "SEVK_BEKLIYOR", label: "Sevke Hazırla" },
  FATURA_BEKLIYOR: { status: "SEVK_BEKLIYOR", label: "Sevke Hazırla" },
  SEVK_BEKLIYOR: { status: "TESLIM", label: "Teslimata Aktar" },
  KISMI_TESLIM: { status: "TESLIM", label: "Teslimi Tamamla" },
};

export function transitionBlockReason(order: UretimTakipOrder, target: string): string | null {
  if (target === "URETIMDE" && !order.hasBom) {
    return "Üretime geçmek için önce MRP/BOM reçetesi oluşturulmalı.";
  }
  if (target === "KALITE") {
    if (order.workOrderTotal === 0) return "Kaliteye göndermek için önce iş emri açılmalı.";
    const kalan = order.workOrderTotal - order.workOrderCompleted;
    if (kalan > 0) return `${kalan} iş emri henüz tamamlanmadı.`;
  }
  if (["SEVK_BEKLIYOR", "KISMI_TESLIM", "TESLIM"].includes(target) && !order.qualityPassed) {
    return "Kalite kontrolden “Geçti” onayı olmadan sevkiyata geçilemez.";
  }
  return null;
}

export function stageActionFor(order: UretimTakipOrder): StageAction | null {
  const next = NEXT_STAGE[order.status];
  if (!next) return null;
  return { ...next, blockedReason: transitionBlockReason(order, next.status) };
}

export function getDaysRemaining(dueDate: string | Date | null): number | null {
  if (!dueDate) return null;
  const target = new Date(dueDate);
  const now = new Date();
  target.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 3600 * 24));
}

export function isOrderOverdue(order: UretimTakipOrder): boolean {
  if (["TAMAMLANDI", "TESLIM"].includes(order.status)) return false;
  const days = getDaysRemaining(order.dueDate);
  return days !== null && days < 0;
}

export function matchesStage(status: string, stageKey: ProductionStageKey): boolean {
  if (stageKey === "TAMAMLANDI") return status === "TAMAMLANDI" || status === "TESLIM";
  return status === stageKey;
}

export function isActiveOrder(status: string): boolean {
  return !["TAMAMLANDI", "TESLIM", "IPTAL"].includes(status);
}

export function countByStage(orders: UretimTakipOrder[], stageKey: ProductionStageKey): number {
  return orders.filter((o) => matchesStage(o.status, stageKey)).length;
}

export interface StageKpi {
  label: string;
  value: number;
  icon: LucideIcon;
  gradient: string;
  stageKey?: ProductionStageKey;
}

export function buildStageKpis(orders: UretimTakipOrder[]): StageKpi[] {
  const active = orders.filter((o) => isActiveOrder(o.status));
  const overdue = active.filter(isOrderOverdue).length;

  return [
    { label: "Aktif Sipariş", value: active.length, icon: Package, gradient: "from-slate-500 to-slate-700" },
    { label: "Geciken", value: overdue, icon: Package, gradient: "from-rose-500 to-red-600" },
    ...PRODUCTION_STAGES.slice(0, 5).map((s) => ({
      label: s.label,
      value: countByStage(orders, s.key),
      icon: s.icon,
      gradient:
        s.key === "ALINDI"
          ? "from-sky-500 to-blue-600"
          : s.key === "URETIMDE"
            ? "from-amber-500 to-orange-600"
            : s.key === "KALITE"
              ? "from-indigo-500 to-purple-600"
              : s.key === "KISMI_TESLIM"
                ? "from-cyan-500 to-teal-600"
                : "from-teal-500 to-cyan-600",
      stageKey: s.key,
    })),
  ];
}
