import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  FINISHED_PRODUCT_STOCK_CATEGORY,
  isFinishedProductStock,
  productStockError,
} from "@/lib/delivery-logistics";
import { nextMaterialCode } from "@/lib/material-code";
import { stokEksiMi } from "@/lib/stok-liste";

export const PRODUCT_STOCK_REF_KALITE = "KALITE" as const;
export const PRODUCT_STOCK_REF_TESLIMAT = "TESLIMAT" as const;

type BomWithComponents = Prisma.BomGetPayload<{
  include: { components: { include: { material: true } } };
}>;

type StockTx = Pick<typeof prisma, "material" | "stockMovement" | "workOrder" | "bom" | "orderItem">;

export function formatProductStockLabel(m: {
  code: string;
  name: string;
  unit: string;
  currentStock: number;
}): string {
  return `${m.code} — ${m.name} (${m.currentStock} ${m.unit})`;
}

export async function nextProductStockCode(
  tx: Pick<typeof prisma, "material">,
  reservedCodes: Iterable<string> = [],
): Promise<string> {
  return nextMaterialCode(tx, FINISHED_PRODUCT_STOCK_CATEGORY, reservedCodes);
}

export type AutoCreatedStockCard = {
  code: string;
  name: string;
  orderItemId: string;
};

export async function ensureOrderItemStockCards(
  tx: Pick<typeof prisma, "material" | "orderItem">,
  params: { orderId: string; isDemo: boolean; createdByName?: string | null },
): Promise<AutoCreatedStockCard[]> {
  const items = await tx.orderItem.findMany({
    where: { orderId: params.orderId, materialId: null },
  });

  const created: AutoCreatedStockCard[] = [];
  const reservedCodes = new Set<string>();

  for (const item of items) {
    const name = item.description?.trim();
    if (!name) continue;

    const code = await nextProductStockCode(tx, reservedCodes);
    reservedCodes.add(code);

    const material = await tx.material.create({
      data: {
        code,
        name,
        category: FINISHED_PRODUCT_STOCK_CATEGORY,
        unit: "adet",
        currentStock: 0,
        criticalLevel: 0,
        notes: item.productCode
          ? `Sipariş onayı ile otomatik oluşturuldu (ürün kodu: ${item.productCode})`
          : "Sipariş onayı ile otomatik oluşturuldu",
        rawMaterial: item.materialType,
        createdByName: params.createdByName ?? null,
        isDemo: params.isDemo,
      },
    });

    await tx.orderItem.update({
      where: { id: item.id },
      data: { materialId: material.id },
    });

    created.push({ code, name: material.name, orderItemId: item.id });
  }

  return created;
}

export function formatAutoStockToastMessage(cards: AutoCreatedStockCard[]): string | null {
  if (cards.length === 0) return null;
  if (cards.length === 1) {
    return `Yeni ürün için stok kartı otomatik oluşturuldu: ${cards[0].code}`;
  }
  return `${cards.length} ürün için stok kartı otomatik oluşturuldu: ${cards.map((c) => c.code).join(", ")}`;
}

function qualityAutoNote(qualityNo: string, kind: "giris" | "cikis"): string {
  const base = `Kalite Fişi: ${qualityNo} onayı ile sistem tarafından otomatik oluşturuldu`;
  return kind === "giris" ? `${base} (Üretimden giriş)` : `${base} (Üretime çıkış)`;
}

function namesMatch(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (!left || !right) return false;
  return left.includes(right) || right.includes(left);
}

async function resolveBomForProduction(
  tx: StockTx,
  params: { orderId: string; productDescription?: string; orderItemId?: string },
): Promise<BomWithComponents | null> {
  const include = {
    components: { include: { material: true } },
  } as const;

  if (params.orderItemId) {
    const own = await tx.workOrder.findFirst({
      where: { orderItemId: params.orderItemId, deletedAt: null, status: { not: "IPTAL" }, bomId: { not: null } },
      include: { bom: { include } },
      orderBy: { createdAt: "asc" },
    });
    if (own?.bom) return own.bom;
  }

  const single = (await tx.orderItem.count({ where: { orderId: params.orderId } })) <= 1;
  const byName = (list: BomWithComponents[]) =>
    params.productDescription
      ? list.find((b) => namesMatch(b.productName, params.productDescription!))
      : undefined;

  const orderBoms = await tx.bom.findMany({
    where: { orderId: params.orderId },
    include,
    orderBy: { createdAt: "asc" },
  });
  const fromOrder = byName(orderBoms) ?? (single && orderBoms.length === 1 ? orderBoms[0] : undefined);
  if (fromOrder) return fromOrder;

  const workOrders = await tx.workOrder.findMany({
    where: { orderId: params.orderId, deletedAt: null, bomId: { not: null } },
    include: { bom: { include } },
    orderBy: { createdAt: "asc" },
  });

  const woBoms = workOrders.map((wo) => wo.bom).filter((b): b is BomWithComponents => Boolean(b));
  const fromWo = byName(woBoms) ?? (single && woBoms.length === 1 ? woBoms[0] : undefined);
  if (fromWo) return fromWo;

  return single ? (orderBoms[0] ?? woBoms[0] ?? null) : null;
}

export async function recordProductStockEntry(
  tx: StockTx,
  params: {
    materialId: string;
    quantity: number;
    unit: string;
    orderId: string;
    qualityCheckId: string;
    qualityNo: string;
    isDemo: boolean;
  },
): Promise<void> {
  if (params.quantity <= 0) return;

  await tx.stockMovement.create({
    data: {
      materialId: params.materialId,
      type: "GIRIS",
      quantity: params.quantity,
      unit: params.unit,
      note: qualityAutoNote(params.qualityNo, "giris"),
      orderId: params.orderId,
      referenceType: PRODUCT_STOCK_REF_KALITE,
      referenceId: params.qualityCheckId,
      isDemo: params.isDemo,
    },
  });

  await tx.material.update({
    where: { id: params.materialId },
    data: { currentStock: { increment: params.quantity } },
  });
}

export type MaterialShortage = {
  materialId: string;
  name: string;
  unit: string;
  before: number;
  used: number;
  after: number;
};

const fmtStock = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);

export function formatShortageWarning(list: MaterialShortage[]): string | undefined {
  if (list.length === 0) return undefined;
  const merged = new Map<string, MaterialShortage>();
  for (const s of list) {
    const m = merged.get(s.materialId);
    if (m) {
      m.used += s.used;
      m.after = s.after;
    } else merged.set(s.materialId, { ...s });
  }
  const all = [...merged.values()];
  const lines = all
    .slice(0, 3)
    .map((s) => `${s.name}: kayıtlı ${fmtStock(s.before)} ${s.unit}, kullanılan ${fmtStock(s.used)} ${s.unit}, stok şimdi ${fmtStock(s.after)} ${s.unit}`);
  const more = all.length > 3 ? ` ve ${all.length - 3} malzeme daha` : "";
  return `Onay kaydedildi, ama hammadde stoğu eksiye düştü. ${lines.join(" · ")}${more}. Alış girişi eksik olabilir; girince stok düzelir.`;
}

export async function recordBomMaterialConsumption(
  tx: StockTx,
  params: {
    orderId: string;
    orderItemId?: string;
    productDescription?: string;
    producedQty: number;
    qualityCheckId: string;
    qualityNo: string;
    isDemo: boolean;
  },
): Promise<MaterialShortage[]> {
  if (params.producedQty <= 0) return [];

  const bom = await resolveBomForProduction(tx, {
    orderId: params.orderId,
    productDescription: params.productDescription,
    orderItemId: params.orderItemId,
  });

  if (!bom || bom.components.length === 0) return [];

  const factor = bom.outputQty > 0 ? params.producedQty / bom.outputQty : 0;
  if (factor <= 0) return [];

  const shortages: MaterialShortage[] = [];
  for (const comp of bom.components) {
    const qty = Math.round(comp.quantityPer * factor * 1e6) / 1e6;
    if (qty <= 0 || !comp.material) continue;

    const material = comp.material;
    const { currentStock: after } = await tx.material.update({
      where: { id: comp.materialId },
      data: { currentStock: { decrement: qty } },
      select: { currentStock: true },
    });
    const before = after + qty;
    const short = stokEksiMi({ currentStock: after });
    if (short) {
      shortages.push({ materialId: comp.materialId, name: material.name, unit: material.unit, before, used: qty, after });
    }

    await tx.stockMovement.create({
      data: {
        materialId: comp.materialId,
        type: "CIKIS",
        quantity: qty,
        unit: material.unit,
        note: `${qualityAutoNote(params.qualityNo, "cikis")}${short ? ` — stok yetmedi: kayıtlı stok ${fmtStock(before)} ${material.unit}` : ""}`,
        orderId: params.orderId,
        referenceType: PRODUCT_STOCK_REF_KALITE,
        referenceId: params.qualityCheckId,
        isDemo: params.isDemo,
      },
    });
  }
  return shortages;
}

export type OrderItemWithMaterial = Prisma.OrderItemGetPayload<{
  include: { material: true };
}>;

export function assertOrderItemHasProductStock(item: OrderItemWithMaterial): string | null {
  if (!item.materialId || !isFinishedProductStock(item.material)) {
    return productStockError(item.description, item.material);
  }
  return null;
}

export async function loadOrderItemWithMaterial(
  tx: Pick<typeof prisma, "orderItem">,
  orderItemId: string,
): Promise<OrderItemWithMaterial | null> {
  return tx.orderItem.findUnique({
    where: { id: orderItemId },
    include: { material: true },
  });
}

export { FINISHED_PRODUCT_STOCK_CATEGORY };
