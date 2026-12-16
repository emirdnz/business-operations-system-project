import type { Material, OrderItem, OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nextPrefixedCode } from "@/lib/next-code";

export const FINISHED_PRODUCT_STOCK_CATEGORY = "URUN" as const;

export type ProductStockMaterial = Pick<Material, "id" | "name" | "code" | "unit" | "currentStock" | "category">;

export function isFinishedProductStock(
  material: Pick<Material, "category"> | null | undefined,
): boolean {
  return material?.category === FINISHED_PRODUCT_STOCK_CATEGORY;
}

export function productStockError(itemDescription: string, material?: Pick<Material, "category"> | null): string {
  if (material && !isFinishedProductStock(material)) {
    return `"${itemDescription}" kalemi hammadde stokuna bağlı. Sevk için mamul (ürün) stoku seçilmelidir.`;
  }
  return `"${itemDescription}" kaleminde mamul stoku tanımlı değil. Stok modülünde kategori "Ürün" ile kayıt oluşturup sipariş kalemine bağlayın.`;
}

export function shippableQty(item: Pick<OrderItem, "qcApprovedQty" | "quantityDelivered">): number {
  return Math.max(0, item.qcApprovedQty - item.quantityDelivered);
}

export function isFullDelivery(
  item: Pick<OrderItem, "quantity" | "quantityDelivered">,
): boolean {
  return item.quantityDelivered >= item.quantity;
}

export function isPartialDelivery(
  item: Pick<OrderItem, "quantity" | "quantityDelivered">,
): boolean {
  return item.quantityDelivered > 0 && item.quantityDelivered < item.quantity;
}

type ItemLike = Pick<OrderItem, "quantity" | "qcApprovedQty" | "quantityDelivered" | "status">;

export function resolveItemLogisticsStatus(item: ItemLike): string {
  if (item.quantityDelivered >= item.quantity) return "TAM_TESLIM";
  if (item.quantityDelivered > 0) return "KISMI_TESLIM";
  if (item.qcApprovedQty >= item.quantity) return "SEVK_HAZIR";
  if (item.qcApprovedQty > 0) return "KISMI_HAZIR";
  if (item.status === "URETIMDE") return "URETIMDE";
  if (["SEVK_HAZIR", "KISMI_HAZIR", "KISMI_TESLIM", "TAM_TESLIM"].includes(item.status)) return "BEKLIYOR";
  return item.status || "BEKLIYOR";
}

export function resolveOrderLogisticsStatus(items: ItemLike[]): OrderStatus {
  if (items.length === 0) return "SEVK_BEKLIYOR";

  const allDelivered = items.every((i) => i.quantityDelivered >= i.quantity);
  if (allDelivered) return "TESLIM";

  const anyDelivered = items.some((i) => i.quantityDelivered > 0);
  if (anyDelivered) return "KISMI_TESLIM";

  const anyShippable = items.some((i) => shippableQty(i) > 0);
  if (anyShippable) return "SEVK_BEKLIYOR";

  return "KALITE";
}

export async function syncOrderLogisticsStatus(
  tx: Pick<typeof prisma, "orderItem" | "order">,
  orderId: string,
): Promise<void> {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  const nextStatus = resolveOrderLogisticsStatus(items);

  const allDelivered = nextStatus === "TESLIM";
  await tx.order.update({
    where: { id: orderId },
    data: {
      status: nextStatus,
      ...(allDelivered ? { deliveredDate: new Date() } : {}),
    },
  });

  for (const item of items) {
    const itemStatus = resolveItemLogisticsStatus(item);
    if (item.status !== itemStatus) {
      await tx.orderItem.update({
        where: { id: item.id },
        data: { status: itemStatus },
      });
    }
  }
}

export async function nextDeliveryNo(
  tx: Pick<typeof prisma, "deliveryNote">,
  isDemo: boolean,
): Promise<string> {
  const year = new Date().getFullYear();
  return nextPrefixedCode(tx.deliveryNote, `IRS-${year}-`, {
    field: "deliveryNo",
    where: { isDemo },
    pad: 4,
  });
}
