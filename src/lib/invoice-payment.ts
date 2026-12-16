import { prisma } from "@/lib/prisma";

export const PAYMENT_STATUSES = ["ODENMEDI", "KISMEN_ODENDI", "ODENDI"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INVOICE_PAYMENT_CATEGORY = "FATURA_ODEME";

export function isReservedPaymentCategory(category: string | null | undefined): boolean {
  if (!category) return false;
  return (
    category.trim().toLocaleUpperCase("tr-TR").replace(/[\s-]+/g, "_") ===
    INVOICE_PAYMENT_CATEGORY
  );
}

const EPSILON = 0.01;

export function derivePaymentStatus(totalPaid: number, totalAmount: number): PaymentStatus {
  if (totalAmount > 0 && totalPaid >= totalAmount - EPSILON) return "ODENDI";
  if (totalPaid > EPSILON) return "KISMEN_ODENDI";
  return "ODENMEDI";
}

export function paymentStatusLabel(status: string): string {
  switch (status) {
    case "ODENDI":
      return "Ödendi";
    case "KISMEN_ODENDI":
      return "Kısmen Ödendi";
    default:
      return "Ödenmedi";
  }
}

type PaymentTx = Pick<typeof prisma, "invoice" | "invoicePayment" | "order">;

export async function recalcInvoicePaymentStatus(
  tx: PaymentTx,
  invoiceId: string,
): Promise<{ paymentStatus: PaymentStatus; totalPaid: number }> {
  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    select: { totalAmount: true, paymentStatus: true, orderId: true },
  });
  if (!invoice) throw new Error("Fatura bulunamadı.");

  const payments = await tx.invoicePayment.findMany({
    where: { invoiceId, deletedAt: null },
    select: { amount: true },
  });
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const paymentStatus = derivePaymentStatus(totalPaid, Number(invoice.totalAmount));

  if (paymentStatus !== invoice.paymentStatus) {
    await tx.invoice.update({ where: { id: invoiceId }, data: { paymentStatus } });
  }

  if (invoice.orderId) {
    await tx.order.update({
      where: { id: invoice.orderId },
      data: { financialStatus: paymentStatus === "ODENDI" ? "ODENDI" : "FATURALANDI" },
    });
  }

  return { paymentStatus, totalPaid };
}
