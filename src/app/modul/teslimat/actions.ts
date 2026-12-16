"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import {
  nextDeliveryNo,
  shippableQty,
  syncOrderLogisticsStatus,
  isFinishedProductStock,
  productStockError,
} from "@/lib/delivery-logistics";
import { lineNoAt } from "@/lib/account-code";
import { normalizePhone, validatePhone } from "@/lib/phone";
import { EXPENSE_FIELDS, EMPTY_EXPENSES, type ExpenseAmounts } from "@/lib/export-expenses";

function parseExpenseForm(formData: FormData): ExpenseAmounts {
  const out: ExpenseAmounts = { ...EMPTY_EXPENSES };
  for (const f of EXPENSE_FIELDS) {
    const raw = formData.get(f.key)?.toString().trim();
    const n = raw ? Number(raw) : 0;
    out[f.key] = Number.isFinite(n) && n > 0 ? Math.min(n, 100_000_000) : 0;
  }
  return out;
}

export async function setDueDate(orderId: string, due: string) {
  await requireRole(editRolesForModule("teslimat"));
  await prisma.order.update({
    where: { id: orderId },
    data: { dueDate: due ? new Date(due) : null },
  });
  revalidatePath("/modul/teslimat");
  return { ok: true };
}

type DeliveryLineInput = { orderItemId: string; quantity: number };

function parseDeliveryLines(raw: string | null): DeliveryLineInput[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row) => ({
        orderItemId: String(row.orderItemId ?? ""),
        quantity: Number(row.quantity ?? 0),
      }))
      .filter((row) => row.orderItemId && row.quantity > 0);
  } catch {
    return [];
  }
}

export async function createDeliveryNote(
  orderId: string,
  formData: FormData,
): Promise<{ ok: boolean; error?: string; deliveryNoteId?: string }> {
  const { session } = await requireRole(editRolesForModule("teslimat"));
  if (!session) return { ok: false, error: "Yetkisiz işlem." };
  const scope = demoFilter(session);

  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo: scope.isDemo, deletedAt: null },
    include: {
      items: { include: { material: true } },
      customer: { select: { companyName: true, shippingAddress: true, address: true } },
      supplier: { select: { companyName: true, shippingAddress: true, address: true } },
      _count: { select: { workOrders: true } },
    },
  });

  if (!order) return { ok: false, error: "Sipariş bulunamadı." };
  if (order._count.workOrders === 0) {
    return { ok: false, error: "İş emri oluşturulmadan teslimat fişi kesilemez." };
  }

  let lines = parseDeliveryLines(formData.get("itemsJson")?.toString() ?? null);

  if (lines.length === 0) {
    lines = order.items
      .map((item) => ({ orderItemId: item.id, quantity: shippableQty(item) }))
      .filter((l) => l.quantity > 0);
  }

  if (lines.length === 0) {
    return { ok: false, error: "Sevk edilebilir kalem bulunamadı. Önce kalite onayı gerekir." };
  }

  const itemMap = new Map(order.items.map((i) => [i.id, i]));

  const toplananlar = new Map<string, number>();
  for (const l of lines) toplananlar.set(l.orderItemId, (toplananlar.get(l.orderItemId) ?? 0) + l.quantity);
  lines = [...toplananlar].map(([orderItemId, quantity]) => ({ orderItemId, quantity }));

  const kartBasinaIstenen = new Map<string, number>();

  for (const line of lines) {
    const item = itemMap.get(line.orderItemId);
    if (!item) return { ok: false, error: "Geçersiz sipariş kalemi." };
    const max = shippableQty(item);
    if (line.quantity > max + 0.0001) {
      if (item.qcApprovedQty <= 0) {
        return {
          ok: false,
          error: `"${item.description}" için kalite onayı yok. Kalite kontrolden geçmeden sevk edilemez.`,
        };
      }
      if (max <= 0) {
        return {
          ok: false,
          error: `"${item.description}" için kalite onaylı ${item.qcApprovedQty} adedin tamamı sevk edilmiş.`,
        };
      }
      return {
        ok: false,
        error: `"${item.description}" için en fazla ${max} adet sevk edilebilir (kalite onaylı ${item.qcApprovedQty}, sevk edilen ${item.quantityDelivered}).`,
      };
    }
    if (!item.materialId || !isFinishedProductStock(item.material)) {
      return {
        ok: false,
        error: productStockError(item.description, item.material),
      };
    }
    const material = item.material!;
    const istenen = (kartBasinaIstenen.get(material.id) ?? 0) + line.quantity;
    kartBasinaIstenen.set(material.id, istenen);
    if (material.currentStock < istenen - 0.0001) {
      return {
        ok: false,
        error: `Yetersiz mamul stoku: "${item.description}" — depoda ${material.currentStock} ${material.unit}, sevk istenen: ${istenen}. Kalite onayı ile stoğa giriş yapıldığından emin olun.`,
      };
    }
  }

  const shippingCompany = formData.get("shippingCompany")?.toString().trim() || null;
  const trackingNumber = formData.get("trackingNumber")?.toString().trim() || null;
  const customerAgreementNo = formData.get("customerAgreementNo")?.toString().trim() || null;
  const vehiclePlate = formData.get("vehiclePlate")?.toString().trim() || null;
  const driverName = formData.get("driverName")?.toString().trim() || null;
  const driverPhoneRaw = formData.get("driverPhone")?.toString().trim() || "";
  const driverPhoneErr = validatePhone(driverPhoneRaw);
  if (driverPhoneErr) return { ok: false, error: `Şoför telefonu: ${driverPhoneErr}` };
  const driverPhone = normalizePhone(driverPhoneRaw) ?? null;
  const recipientName = formData.get("recipientName")?.toString().trim() || null;
  const notes = formData.get("notes")?.toString().trim() || null;
  const expenses = parseExpenseForm(formData);
  const deliveryAddress =
    formData.get("deliveryAddress")?.toString().trim() ||
    order.customer?.shippingAddress ||
    order.supplier?.shippingAddress ||
    order.customer?.address ||
    null;

  try {
    const deliveryNoteId = await prisma.$transaction(async (tx) => {
      const deliveryNo = await nextDeliveryNo(tx, scope.isDemo);
      const now = new Date();

      const note = await tx.deliveryNote.create({
        data: {
          deliveryNo,
          orderId: order.id,
          status: "ONAYLANDI",
          shippingCompany,
          trackingNumber,
          customerAgreementNo,
          vehiclePlate,
          driverName,
          driverPhone,
          recipientName,
          deliveryAddress,
          notes,
          freightCostTry: expenses.freightCostTry,
          insuranceCostTry: expenses.insuranceCostTry,
          customsCostTry: expenses.customsCostTry,
          deliveredAt: now,
          createdByName: `${session.fullName} (${session.role})`,
          isDemo: scope.isDemo,
          items: {
            create: lines.map((line, idx) => {
              const item = itemMap.get(line.orderItemId)!;
              return {
                orderItemId: item.id,
                lineNo: item.lineNo ?? lineNoAt(idx),
                productCode: item.productCode,
                description: item.description,
                quantityDelivered: line.quantity,
                unit: item.material?.unit ?? "adet",
              };
            }),
          },
        },
        include: { items: true },
      });

      for (const line of lines) {
        const item = itemMap.get(line.orderItemId)!;
        const material = item.material!;

        await tx.stockMovement.create({
          data: {
            materialId: material.id,
            type: "CIKIS",
            quantity: line.quantity,
            unit: material.unit,
            note: `Teslimat fişi ${deliveryNo}`,
            orderId: order.id,
            customerId: order.customerId,
            supplierId: order.supplierId,
            referenceType: "TESLIMAT",
            referenceId: note.id,
            deliveryNoteId: note.id,
            createdById: session.id,
            isDemo: scope.isDemo,
          },
        });

        const dusulen = await tx.material.updateMany({
          where: { id: material.id, currentStock: { gte: line.quantity - 0.0001 } },
          data: { currentStock: { decrement: line.quantity } },
        });
        if (dusulen.count === 0) {
          throw new Error(
            `Yetersiz stok: ${material.name}. Bu sırada başka bir hareket işlenmiş olabilir — listeyi yenileyip tekrar deneyin.`,
          );
        }

        await tx.orderItem.update({
          where: { id: item.id },
          data: {
            quantityDelivered: { increment: line.quantity },
          },
        });
      }

      await syncOrderLogisticsStatus(tx, order.id);

      await tx.order.update({
        where: { id: order.id },
        data: {
          deliveryNo: note.deliveryNo,
          shippingCompany: shippingCompany ?? undefined,
          trackingNumber: trackingNumber ?? undefined,
          customerAgreementNo: customerAgreementNo ?? undefined,
        },
      });

      return note.id;
    });

    revalidatePath("/modul/teslimat");
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/stok");
    revalidatePath("/");
    return { ok: true, deliveryNoteId };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "Teslimat fişi oluşturulamadı." };
  }
}

export async function markDelivered(
  orderId: string,
  formData?: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const fd = formData ?? new FormData();
  const res = await createDeliveryNote(orderId, fd);
  return { ok: res.ok, error: res.error };
}

export async function undoDelivery(orderId: string): Promise<{ ok: boolean; error?: string }> {
  return {
    ok: false,
    error: "Tek irsaliye iptali için teslimat listesindeki İptal butonunu kullanın.",
  };
}

export async function cancelDeliveryNote(
  deliveryNoteId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(editRolesForModule("teslimat"));
  if (!session) return { ok: false, error: "Yetkisiz işlem." };
  const scope = demoFilter(session);

  const note = await prisma.deliveryNote.findFirst({
    where: { id: deliveryNoteId, isDemo: scope.isDemo, deletedAt: null },
    include: {
      items: { include: { orderItem: { include: { material: true } } } },
    },
  });

  if (!note) return { ok: false, error: "İrsaliye bulunamadı." };
  if (note.status === "IPTAL") return { ok: false, error: "İrsaliye zaten iptal edilmiş." };
  if (note.invoiceId) {
    return { ok: false, error: "Faturalandırılmış irsaliye iptal edilemez." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      for (const line of note.items) {
        const item = line.orderItem;
        await tx.orderItem.update({
          where: { id: item.id },
          data: { quantityDelivered: { decrement: line.quantityDelivered } },
        });

        if (item.materialId && item.material) {
          await tx.stockMovement.create({
            data: {
              materialId: item.materialId,
              type: "GIRIS",
              quantity: line.quantityDelivered,
              unit: line.unit,
              note: `İrsaliye iptal: ${note.deliveryNo}`,
              orderId: note.orderId,
              referenceType: "TESLIMAT_IPTAL",
              referenceId: note.id,
              deliveryNoteId: note.id,
              createdById: session.id,
              isDemo: scope.isDemo,
            },
          });
          await tx.material.update({
            where: { id: item.materialId },
            data: { currentStock: { increment: line.quantityDelivered } },
          });
        }
      }

      await tx.deliveryNote.update({
        where: { id: note.id },
        data: { status: "IPTAL" },
      });

      await syncOrderLogisticsStatus(tx, note.orderId);
    });

    revalidatePath("/modul/teslimat");
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/stok");
    revalidatePath("/modul/fatura");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "İrsaliye iptal edilemedi." };
  }
}
