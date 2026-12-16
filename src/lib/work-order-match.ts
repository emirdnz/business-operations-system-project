type WorkOrderLike = {
  orderItemId?: string | null;
  bom?: { outputMaterialId?: string | null } | null;
};

type OrderItemLike = {
  id: string;
  materialId?: string | null;
};

export function workOrderMatchesItem(wo: WorkOrderLike, item: OrderItemLike): boolean {
  if (wo.orderItemId) return wo.orderItemId === item.id;
  return Boolean(wo.bom?.outputMaterialId && wo.bom.outputMaterialId === item.materialId);
}

export function resolveItemProduction<T extends WorkOrderLike & { producedQty: number; scrapQty?: number }>(
  workOrders: T[],
  item: OrderItemLike,
): { produced: number; scrapped: number } {
  const mine = workOrders.filter((w) => workOrderMatchesItem(w, item));
  return {
    produced: mine.reduce((max, w) => Math.max(max, w.producedQty), 0),
    scrapped: mine.reduce((sum, w) => sum + (w.scrapQty ?? 0), 0),
  };
}
