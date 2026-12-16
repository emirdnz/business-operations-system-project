import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function syncOrdersFinancialAfterInvoicing(
  tx: Pick<typeof prisma, "deliveryNote" | "order">,
  orderIds: string[],
): Promise<void> {
  for (const orderId of [...new Set(orderIds)]) {
    const pending = await tx.deliveryNote.count({
      where: {
        orderId,
        status: "ONAYLANDI",
        invoiceId: null,
        deletedAt: null,
      },
    });
    if (pending === 0) {
      const hasInvoiced = await tx.deliveryNote.count({
        where: { orderId, status: "ONAYLANDI", invoiceId: { not: null }, deletedAt: null },
      });
      if (hasInvoiced > 0) {
        await tx.order.update({
          where: { id: orderId },
          data: { financialStatus: "FATURALANDI" },
        });
      }
    }
  }
}

export type DeliveryNoteForBilling = Prisma.DeliveryNoteGetPayload<{
  include: {
    items: { include: { orderItem: true } };
    order: {
      select: {
        id: true;
        orderNo: true;
        partyType: true;
        customerId: true;
        supplierId: true;
        currency: true;
        taxRate: true;
      };
    };
  };
}>;
