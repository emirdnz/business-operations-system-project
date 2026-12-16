"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { QUALITY_ROLES } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { createQualityCheckSchema, parseForm } from "@/lib/validation";
import { syncOrderLogisticsStatus } from "@/lib/delivery-logistics";
import { resolveItemProduction } from "@/lib/work-order-match";
import { nextQualityNo } from "@/lib/sequences";
import {
  type MaterialShortage,
  assertOrderItemHasProductStock,
  formatShortageWarning,
  loadOrderItemWithMaterial,
  recordBomMaterialConsumption,
  recordProductStockEntry,
} from "@/lib/product-stock";

type QcTx = Pick<
  typeof prisma,
  "orderItem" | "order" | "material" | "stockMovement" | "workOrder" | "bom" | "qualityCheck"
>;

class QualityAbort extends Error {}

const QC_TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

type PassResult = { ok: true; approvedQty: number; shortages: MaterialShortage[] } | { ok: false; error: string };

function revalidateQualityPaths() {
  revalidatePath("/modul/kalite");
  revalidatePath("/modul/teslimat");
  revalidatePath("/modul/siparis");
  revalidatePath("/modul/is-emri");
  revalidatePath("/modul/stok");
  revalidatePath("/modul/stok/hareketler");
  revalidatePath("/");
}

async function demoScopeWritable() {
  const { session } = await requireRole([...QUALITY_ROLES]);
  return isDemoUser(session);
}

async function applyQualityPassToItem(
  tx: QcTx,
  orderItemId: string,
  approvedQty: number,
  qualityCheckId: string,
  qualityNo: string,
  isDemo: boolean,
): Promise<PassResult> {
  let item = await loadOrderItemWithMaterial(tx, orderItemId);
  if (!item) return { ok: false, error: "Sipariş kalemi bulunamadı." };

  if (!item.materialId && item.description) {
    const existingMat = await tx.material.findFirst({
      where: { name: item.description, category: "URUN", deletedAt: null }
    });
    if (existingMat) {
      item = await tx.orderItem.update({
        where: { id: item.id },
        data: { materialId: existingMat.id },
        include: { material: true }
      });
    }
  }

  const stockErr = assertOrderItemHasProductStock(item);
  if (stockErr) return { ok: false, error: stockErr };

  const remainingByOrder = Math.max(0, item.quantity - item.qcApprovedQty);
  const workOrders = await tx.workOrder.findMany({
    where: { orderId: item.orderId, deletedAt: null, status: { not: "IPTAL" } },
    select: { producedQty: true, orderItemId: true, bom: { select: { outputMaterialId: true } } },
  });
  const { produced } = resolveItemProduction(workOrders, item);
  const remaining =
    produced > 0
      ? Math.min(remainingByOrder, Math.max(0, produced - item.qcApprovedQty))
      : remainingByOrder;

  const qty = approvedQty > 0 ? approvedQty : remaining;
  if (qty <= 0) {
    return {
      ok: false,
      error:
        produced > 0 && remainingByOrder > 0
          ? `Üretilen ${produced} adedin hepsi zaten onaylı (önceki onay ${item.qcApprovedQty}). Yeni üretim girilmeden onay verilemez.`
          : "Onaylanacak miktar kalmadı veya geçersiz.",
    };
  }
  if (qty > remaining) {
    const uretilen = produced > 0 ? `, üretilen ${produced}` : "";
    return {
      ok: false,
      error: `En fazla ${remaining} adet onaylanabilir (sipariş ${item.quantity}${uretilen}, önceki onay ${item.qcApprovedQty}). Girilen: ${qty}.`,
    };
  }

  await tx.orderItem.update({
    where: { id: orderItemId },
    data: { qcApprovedQty: { increment: qty } },
  });

  await recordProductStockEntry(tx, {
    materialId: item.materialId!,
    quantity: qty,
    unit: item.material!.unit,
    orderId: item.orderId,
    qualityCheckId,
    qualityNo,
    isDemo,
  });

  const shortages = await recordBomMaterialConsumption(tx, {
    orderId: item.orderId,
    orderItemId: item.id,
    productDescription: item.description,
    producedQty: qty,
    qualityCheckId,
    qualityNo,
    isDemo,
  });

  await syncOrderLogisticsStatus(tx, item.orderId);

  return { ok: true, approvedQty: qty, shortages };
}

async function applyQualityPassToOrder(
  tx: QcTx,
  orderId: string,
  qualityCheckId: string,
  qualityNo: string,
  isDemo: boolean,
): Promise<PassResult> {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    include: { material: true },
  });

  for (let i = 0; i < items.length; i++) {
    if (!items[i].materialId && items[i].description) {
      const existingMat = await tx.material.findFirst({
        where: { name: items[i].description, category: "URUN", deletedAt: null }
      });
      if (existingMat) {
        items[i] = await tx.orderItem.update({
          where: { id: items[i].id },
          data: { materialId: existingMat.id },
          include: { material: true }
        });
      }
    }
  }

  const workOrders = await tx.workOrder.findMany({
    where: { orderId, deletedAt: null, status: { not: "IPTAL" } },
    select: { producedQty: true, orderItemId: true, bom: { select: { outputMaterialId: true } } },
  });

  let total = 0;
  const shortages: MaterialShortage[] = [];
  for (const item of items) {
    const remainingByOrder = Math.max(0, item.quantity - item.qcApprovedQty);
    if (remainingByOrder <= 0) continue;

    const { produced } = resolveItemProduction(workOrders, item);

    const remaining =
      produced > 0
        ? Math.min(remainingByOrder, Math.max(0, produced - item.qcApprovedQty))
        : remainingByOrder;
    if (remaining <= 0) continue;

    const stockErr = assertOrderItemHasProductStock(item);
    if (stockErr) return { ok: false, error: stockErr };

    await tx.orderItem.update({
      where: { id: item.id },
      data: { qcApprovedQty: { increment: remaining } },
    });

    await recordProductStockEntry(tx, {
      materialId: item.materialId!,
      quantity: remaining,
      unit: item.material!.unit,
      orderId: item.orderId,
      qualityCheckId,
      qualityNo,
      isDemo,
    });

    shortages.push(...(await recordBomMaterialConsumption(tx, {
      orderId: item.orderId,
      orderItemId: item.id,
      productDescription: item.description,
      producedQty: remaining,
      qualityCheckId,
      qualityNo,
      isDemo,
    })));
    total += remaining;
  }

  if (total <= 0) {
    return { ok: false, error: "Onaylanacak miktar kalmadı: kalemlerin hepsi onaylı ya da üretilen adet zaten onaylanmış." };
  }

  await syncOrderLogisticsStatus(tx, orderId);
  return { ok: true, approvedQty: total, shortages };
}

async function applyQualityFailToOrder(tx: QcTx, orderId: string) {
  await tx.order.update({
    where: { id: orderId },
    data: { status: "URETIMDE" },
  });
  await tx.workOrder.updateMany({
    where: { orderId, deletedAt: null, status: "TAMAMLANDI" },
    data: { status: "URETIMDE" },
  });
}

async function applyQualityFailToItem(tx: QcTx, orderItemId: string, orderId: string) {
  await tx.order.update({
    where: { id: orderId },
    data: { status: "URETIMDE" },
  });
  await tx.workOrder.updateMany({
    where: { orderItemId, deletedAt: null, status: "TAMAMLANDI" },
    data: { status: "URETIMDE" },
  });
}

export async function createQualityCheck(formData: FormData): Promise<{ ok: boolean; error?: string; warning?: string }> {
  const isDemo = await demoScopeWritable();
  const parsed = parseForm(createQualityCheckSchema, {
    orderId: String(formData.get("orderId") ?? "").trim() || undefined,
    orderItemId: String(formData.get("orderItemId") ?? "").trim() || undefined,
    result: String(formData.get("result") ?? "GECTI"),
    measurement: String(formData.get("measurement") ?? "") || undefined,
    defectType: String(formData.get("defectType") ?? "") || undefined,
    scrapCount: Number(formData.get("scrapCount") ?? 0),
    approvedQty: formData.get("approvedQty") ? Number(formData.get("approvedQty")) : undefined,
    inspector: formData.getAll("inspector").filter(Boolean).join(", ") || undefined,
    date: String(formData.get("date") ?? "") || undefined,
    note: String(formData.get("note") ?? "") || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const d = parsed.data;

  if (d.orderId) {
    const woCount = await prisma.workOrder.count({ where: { orderId: d.orderId, deletedAt: null } });
    if (woCount === 0) {
      return { ok: false, error: "İş Emri oluşturulmadan kalite kontrol kaydı eklenemez." };
    }
  }

  const now = new Date();
  let warning: string | undefined;

  try {
    await prisma.$transaction(async (tx) => {
      const qualityNo = await nextQualityNo(tx);
      const qc = await tx.qualityCheck.create({
        data: {
          qualityNo,
          orderId: d.orderId ?? null,
          orderItemId: d.orderItemId ?? null,
          result: d.result,
          approvedQty: d.result === "GECTI" ? (d.approvedQty ?? null) : null,
          measurement: d.measurement ?? null,
          defectType: d.result === "GECTI" ? null : d.defectType ?? null,
          scrapCount: d.scrapCount,
          inspector: d.inspector ?? null,
          date: d.date ? new Date(d.date) : now,
          note: d.note ?? null,
          isDemo,
        },
      });

      if (d.result === "GECTI") {
        const res = d.orderItemId
          ? await applyQualityPassToItem(tx, d.orderItemId, d.approvedQty ?? 0, qc.id, qualityNo, isDemo)
          : d.orderId
            ? await applyQualityPassToOrder(tx, d.orderId, qc.id, qualityNo, isDemo)
            : null;
        if (res && !res.ok) throw new QualityAbort(res.error);
        if (res?.ok) warning = formatShortageWarning(res.shortages);
        if (res?.ok && res.approvedQty !== qc.approvedQty) {
          await tx.qualityCheck.update({ where: { id: qc.id }, data: { approvedQty: res.approvedQty } });
        }
      } else if (d.orderItemId) {
        const item = await tx.orderItem.update({
          where: { id: d.orderItemId },
          data: { status: "URETIMDE" },
        });
        await applyQualityFailToItem(tx, d.orderItemId, item.orderId);
      } else if (d.orderId) {
        await applyQualityFailToOrder(tx, d.orderId);
      }
    }, QC_TX_OPTIONS);
  } catch (err: unknown) {
    if (err instanceof QualityAbort) return { ok: false, error: err.message };
    console.error("createQualityCheck:", err);
    return { ok: false, error: "Kalite kaydı yazılamadı; hiçbir değişiklik yapılmadı." };
  }

  revalidateQualityPaths();
  return { ok: true, warning };
}

export async function deleteQualityCheck(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { session } = await requireRole(["ADMIN", "YONETIM"]);

    await prisma.$transaction(async (tx) => {
      const qc = await tx.qualityCheck.findUnique({
        where: { id },
        include: { orderItem: true },
      });
      if (!qc) throw new Error("Kayıt bulunamadı");

      const orderId = qc.orderId ?? qc.orderItem?.orderId ?? null;
      const movements = await tx.stockMovement.findMany({
        where: { referenceType: "KALITE", referenceId: id },
      });

      const items = qc.orderItemId
        ? await tx.orderItem.findMany({ where: { id: qc.orderItemId } })
        : orderId
          ? await tx.orderItem.findMany({ where: { orderId } })
          : [];
      const newApproved = new Map(items.map((it) => [it.id, it.qcApprovedQty]));
      for (const mov of movements) {
        if (mov.type !== "GIRIS") continue;
        let left = mov.quantity;
        for (const it of items) {
          if (left <= 0) break;
          if (!qc.orderItemId && it.materialId !== mov.materialId) continue;
          const current = newApproved.get(it.id) ?? 0;
          const take = Math.min(left, current);
          newApproved.set(it.id, current - take);
          left -= take;
        }
      }
      for (const it of items) {
        const approved = newApproved.get(it.id) ?? it.qcApprovedQty;
        if (approved === it.qcApprovedQty) continue;
        if (approved < it.quantityDelivered) {
          throw new Error(
            `"${it.description}" kaleminden ${it.quantityDelivered} adet sevk edilmiş; kayıt silinirse onay ${approved} adede düşer. Önce ilgili irsaliyeyi iptal edin.`,
          );
        }
        await tx.orderItem.update({ where: { id: it.id }, data: { qcApprovedQty: approved } });
      }

      for (const mov of movements) {
        if (mov.type === "GIRIS") {
          const r = await tx.material.updateMany({
            where: { id: mov.materialId, currentStock: { gte: mov.quantity } },
            data: { currentStock: { decrement: mov.quantity } },
          });
          if (r.count === 0) {
            const m = await tx.material.findUnique({
              where: { id: mov.materialId },
              select: { name: true, currentStock: true, unit: true },
            });
            throw new Error(
              `"${m?.name ?? "Ürün"}" stoğunda ${m?.currentStock ?? 0} ${m?.unit ?? ""} var; bu onayla giren ${mov.quantity} geri alınamıyor (ürün sevk edilmiş ya da kullanılmış).`,
            );
          }
        } else if (mov.type === "CIKIS") {
          await tx.material.update({
            where: { id: mov.materialId },
            data: { currentStock: { increment: mov.quantity } },
          });
        }
      }

      await tx.stockMovement.updateMany({
        where: { referenceType: "KALITE", referenceId: id },
        data: { deletedAt: new Date() },
      });

      await tx.qualityCheck.update({
        where: { id },
        data: { deletedAt: new Date(), deletedBy: session.id as string },
      });

      if (orderId) await syncOrderLogisticsStatus(tx, orderId);
    }, QC_TX_OPTIONS);

    revalidateQualityPaths();
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "Silinemedi." };
  }
}

export async function updateQualityCheck(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireRole(["ADMIN", "YONETIM"]);

    const defectType = String(formData.get("defectType") ?? "") || null;
    const scrapCount = Number(formData.get("scrapCount") ?? 0);
    const measurement = String(formData.get("measurement") ?? "") || null;
    const inspector = String(formData.get("inspector") ?? "") || null;
    const note = String(formData.get("note") ?? "") || null;

    const existing = await prisma.qualityCheck.findUnique({ where: { id } });
    if (!existing) throw new Error("Kayıt bulunamadı");

    await prisma.qualityCheck.update({
      where: { id },
      data: {
        defectType: existing.result === "GECTI" ? null : defectType,
        scrapCount,
        measurement,
        inspector,
        note,
      },
    });
    revalidatePath("/modul/kalite");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "Güncellenemedi." };
  }
}
