"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { SCRAP_REASONS, REWORK_CAUSES, reworkCause, WORK_ORDER_DELAY_REASONS } from "@/lib/constants";
import { createWorkOrderSchema, parseForm, updateWorkOrderStatusSchema } from "@/lib/validation";
import { requireRole } from "@/lib/auth";
import { PRODUCTION_ROLES } from "@/lib/roles";
import { resolveMinutes } from "@/lib/duration";
import { AuditService } from "@/lib/services/audit-service";
import { nextWorkOrderNo } from "@/lib/sequences";

export async function createWorkOrder(formData: FormData) {
  const { scope } = await requireRole([...PRODUCTION_ROLES]);

  const orderId = String(formData.get("orderId") ?? "");
  const plannedStart = String(formData.get("plannedStart") ?? "");
  const plannedEnd = String(formData.get("plannedEnd") ?? "");
  const notes = String(formData.get("notes") ?? "");
  const machineId = String(formData.get("machineId") ?? "");
  const operator = String(formData.get("operator") ?? "");
  const bomIdRaw = String(formData.get("bomId") ?? "");
  const bomId = bomIdRaw ? bomIdRaw : null;

  if (!orderId || !machineId || !operator) {
    return { ok: false, error: "Sipariş, makine ve operatör alanları zorunludur." };
  }

  const startDate = plannedStart ? new Date(plannedStart) : new Date();
  const endDate = plannedEnd ? new Date(plannedEnd) : startDate;

  const leaves = await prisma.employeeLeave.findMany({
    where: {
      employeeId: operator,
      status: "ONAYLANDI",
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
  });

  if (leaves.length > 0) {
    return { ok: false, error: "Seçilen operatör bu tarihler arasında izinli olduğu için atama yapılamaz." };
  }

  const existingOrder = await prisma.order.findFirst({
    where: { id: orderId, isDemo: scope.isDemo },
  });
  if (!existingOrder) return { ok: false, error: "Sipariş bulunamadı." };

  const workOrderNo = await nextWorkOrderNo();

  await prisma.$transaction(async (tx) => {
    await tx.workOrder.create({
      data: {
        workOrderNo,
        orderId,
        bomId,
        status: "BEKLIYOR",
        plannedStart: plannedStart ? new Date(plannedStart) : new Date(),
        plannedEnd: plannedEnd ? new Date(plannedEnd) : null,
        notes: notes || null,
        steps: {
          create: [
            {
              sequence: 1,
              name: "Genel Üretim",
              status: "BEKLIYOR",
              machineId,
              employeeId: operator,
            }
          ],
        },
      },
    });

    if (existingOrder.status === "ALINDI") {
      await tx.order.update({
        where: { id: orderId },
        data: { status: "URETIMDE" },
      });
    }
  });

  revalidatePath("/modul/siparis");
  revalidatePath("/modul/is-emri");
  return { ok: true };
}

async function revertOrderIfProductionCleared(
  client: { workOrder: typeof prisma.workOrder; order: typeof prisma.order },
  orderId: string,
) {
  const activeWos = await client.workOrder.count({
    where: { orderId, deletedAt: null, status: { not: "IPTAL" } },
  });
  if (activeWos > 0) return;

  const order = await client.order.findUnique({ where: { id: orderId }, select: { status: true } });
  if (order?.status !== "URETIMDE") return;

  await client.order.update({ where: { id: orderId }, data: { status: "ALINDI" } });
}

export async function updateWorkOrderStatus(id: string, rawStatus: string) {
  await requireRole([...PRODUCTION_ROLES]);
  const parsed = updateWorkOrderStatusSchema.safeParse({ id, status: rawStatus });
  if (!parsed.success) return { ok: false, error: "Geçersiz iş emri durumu." };

  const updatedWo = await prisma.workOrder.update({
    where: { id },
    data: { status: parsed.data.status },
    include: { order: true },
  });

  if (parsed.data.status === "IPTAL") {
    await revertOrderIfProductionCleared(prisma, updatedWo.orderId);
  }

  if (parsed.data.status === "TAMAMLANDI") {
    const openWos = await prisma.workOrder.count({
      where: {
        orderId: updatedWo.orderId,
        deletedAt: null,
        status: { notIn: ["TAMAMLANDI", "IPTAL"] },
      },
    });
    if (openWos === 0 && ["ALINDI", "URETIMDE"].includes(updatedWo.order.status)) {
      await prisma.order.update({
        where: { id: updatedWo.orderId },
        data: { status: "KALITE" },
      });
    }
  }

  revalidatePath("/modul/is-emri");
  revalidatePath("/modul/siparis");
  return { ok: true };
}

export async function updateWorkOrderDelay(id: string, rawReason: string, rawNote: string) {
  const { scope } = await requireRole([...PRODUCTION_ROLES]);
  const reason = rawReason.trim();
  const note = rawNote.trim().slice(0, 500);
  if (reason && !WORK_ORDER_DELAY_REASONS.some((r) => r.value === reason)) {
    return { ok: false, error: "Geçersiz gecikme sebebi." };
  }
  const wo = await prisma.workOrder.findFirst({
    where: { id, deletedAt: null, order: { isDemo: scope.isDemo } },
    select: { id: true },
  });
  if (!wo) return { ok: false, error: "İş emri bulunamadı." };

  await prisma.workOrder.update({
    where: { id },
    data: {
      delayReason: reason || null,
      delayNote: note || null,
      delayUpdatedAt: reason || note ? new Date() : null,
    },
  });
  revalidatePath(`/modul/is-emri/${id}`);
  revalidatePath("/");
  return { ok: true };
}

export async function updateStep(
  stepId: string,
  data: {
    machineId: string | null;
    employeeId: string | null;
    estimatedMinutes: number | null;
    actualMinutes: number | null;
    estimatedUnit?: string;
    actualUnit?: string;
    durationUnit?: string;
    delayReason?: string | null;
    status: string;
    producedQty?: number | null;
    scrapQty?: number | null;
  },
) {
  const { session } = await requireRole([...PRODUCTION_ROLES, "OPERATOR"]);
  const isOperator = session.role === "OPERATOR";

  const currentStep = await prisma.routingStep.findUnique({
    where: { id: stepId },
    include: { workOrder: { include: { order: { select: { orderNo: true } } } } },
  });
  if (!currentStep) return { ok: false as const, error: "Adım bulunamadı." };

  if (isOperator) {
    if (currentStep.status === "TAMAMLANDI" || currentStep.status === "ONAY_BEKLIYOR") {
      return { ok: false as const, error: "Bu adım şef onayında veya tamamlanmış — operatör değişiklik yapamaz." };
    }
    if (data.status !== "TAMAMLANDI" && data.status !== "ONAY_BEKLIYOR") {
      return { ok: false as const, error: "İlerlemeyi üretim şefi kaydeder — operatör yalnız “Şefe Gönder” diyebilir." };
    }
    data = {
      ...data,
      status: "ONAY_BEKLIYOR",
      machineId: currentStep.machineId,
      employeeId: currentStep.employeeId,
      estimatedMinutes: currentStep.estimatedMinutes,
      estimatedUnit: undefined,
      producedQty: null,
      scrapQty: null,
    };
  }

  if (currentStep.status === "ONAY_BEKLIYOR" && data.status === "TAMAMLANDI" && isOperator) {
    return { ok: false as const, error: "Onay yetkisi yalnızca üretim şefindedir." };
  }

  if (data.status === "TAMAMLANDI" || data.status === "ONAY_BEKLIYOR") {
    const est = resolveMinutes(data.estimatedMinutes, data.estimatedUnit) ?? currentStep.estimatedMinutes;
    const act = resolveMinutes(data.actualMinutes, data.actualUnit ?? data.durationUnit);
    const delay = (data.delayReason ?? currentStep.delayReason ?? "").trim();
    if (est != null && act != null && act > est && !delay) {
      return {
        ok: false as const,
        error: "Gerçekleşen süre tahmini aştı — gecikme sebebi girilmeden adım kapatılamaz / onaya gönderilemez.",
      };
    }
  }

  if (data.employeeId && data.employeeId !== currentStep.employeeId) {
    const wo = currentStep.workOrder;
    const startDate = wo.plannedStart || new Date();
    const endDate = wo.plannedEnd || startDate;

    const leaves = await prisma.employeeLeave.findMany({
      where: {
        employeeId: data.employeeId,
        status: "ONAYLANDI",
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });

    if (leaves.length > 0) {
      return { ok: false, error: "Seçilen operatör bu iş emrinin tarihlerinde izinli." };
    }
  }

  const estimatedMinutes = resolveMinutes(data.estimatedMinutes, data.estimatedUnit);
  const actualUnit = data.actualUnit ?? data.durationUnit;
  const actualMinutes = resolveMinutes(data.actualMinutes, actualUnit);

  await prisma.$transaction(async (tx) => {
    const updateData: Record<string, unknown> = {
      machineId: data.machineId,
      employeeId: data.employeeId,
      estimatedMinutes,
      actualMinutes,
      status: data.status,
    };

    if (actualUnit) {
      updateData.durationUnit = actualUnit;
    }
    if (data.delayReason !== undefined) {
      updateData.delayReason = data.delayReason;
    }
    if (data.producedQty != null) {
      updateData.producedQty = data.producedQty;
    }
    if (data.scrapQty != null) {
      updateData.scrapQty = data.scrapQty;
    }

    await tx.routingStep.update({
      where: { id: stepId },
      data: updateData,
    });

    const step = await tx.routingStep.findUnique({
      where: { id: stepId },
      include: { workOrder: { include: { steps: true, order: true } } },
    });

    if (step && step.workOrder) {
      const { workOrder } = step;
      const allSteps = workOrder.steps;
      
      if (data.status === "URETIMDE" && workOrder.order.status === "ALINDI") {
        await tx.order.update({
          where: { id: workOrder.orderId },
          data: { status: "URETIMDE" },
        });
        if (workOrder.status === "BEKLIYOR") {
          await tx.workOrder.update({
            where: { id: workOrder.id },
            data: { status: "URETIMDE" },
          });
        }
      }

      const allCompleted = allSteps.every(s => 
        (s.id === stepId ? data.status : s.status) === "TAMAMLANDI"
      );

      if (allCompleted) {
        const resolved = allSteps.map((s) => ({
          sequence: s.sequence,
          produced: s.id === stepId && data.producedQty != null ? data.producedQty : s.producedQty,
          scrap: s.id === stepId && data.scrapQty != null ? data.scrapQty : s.scrapQty,
        }));
        const lastOp = resolved.reduce((a, b) => (b.sequence > a.sequence ? b : a));
        const totalScrap = resolved.reduce((sum, s) => sum + (s.scrap || 0), 0);

        await tx.workOrder.update({
          where: { id: workOrder.id },
          data: {
            status: "TAMAMLANDI",
            producedQty: lastOp.produced || 0,
            scrapQty: totalScrap,
          },
        });
        const openWos = await tx.workOrder.count({
          where: { orderId: workOrder.orderId, deletedAt: null, status: { notIn: ["TAMAMLANDI", "IPTAL"] } },
        });
        if (openWos === 0 && ["ALINDI", "URETIMDE"].includes(workOrder.order.status)) {
          await tx.order.update({
            where: { id: workOrder.orderId },
            data: { status: "KALITE" },
          });
        }
      } else if (workOrder.status === "TAMAMLANDI") {
        await tx.workOrder.update({
          where: { id: workOrder.id },
          data: { status: "URETIMDE" },
        });
        if (workOrder.order.status === "KALITE") {
          await tx.order.update({
            where: { id: workOrder.orderId },
            data: { status: "URETIMDE" },
          });
        }
      }
    }

    if (data.status === "ONAY_BEKLIYOR" && currentStep.status !== "ONAY_BEKLIYOR") {
      await tx.notification.create({
        data: {
          type: "ADIM_ONAY",
          title: `Adım onayı bekliyor: ${currentStep.workOrder.workOrderNo}`,
          message: `${currentStep.name} adımı ${session.fullName} tarafından şef onayına gönderildi (Sipariş: ${currentStep.workOrder.order.orderNo}).`,
          channel: "UYGULAMA",
        },
      });
    }
  });

  revalidatePath("/modul/is-emri");
  revalidatePath("/modul/siparis");
  return { ok: true as const };
}

export async function approveStep(stepId: string) {
  await requireRole([...PRODUCTION_ROLES]);
  const step = await prisma.routingStep.findUnique({
    where: { id: stepId },
    select: { status: true, machineId: true, employeeId: true, estimatedMinutes: true, actualMinutes: true, durationUnit: true, delayReason: true },
  });
  if (!step) return { ok: false as const, error: "Adım bulunamadı." };
  if (step.status !== "ONAY_BEKLIYOR") {
    return { ok: false as const, error: "Bu adım onay beklemiyor." };
  }
  return updateStep(stepId, {
    machineId: step.machineId,
    employeeId: step.employeeId,
    estimatedMinutes: step.estimatedMinutes,
    actualMinutes: step.actualMinutes,
    durationUnit: step.durationUnit ?? undefined,
    delayReason: step.delayReason,
    status: "TAMAMLANDI",
  });
}

export async function rejectStep(stepId: string, reason?: string) {
  await requireRole([...PRODUCTION_ROLES]);
  const step = await prisma.routingStep.findUnique({
    where: { id: stepId },
    include: { workOrder: { include: { order: { select: { orderNo: true } } } } },
  });
  if (!step) return { ok: false as const, error: "Adım bulunamadı." };
  if (step.status !== "ONAY_BEKLIYOR") {
    return { ok: false as const, error: "Bu adım onay beklemiyor." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.routingStep.update({
      where: { id: stepId },
      data: {
        status: "URETIMDE",
        operatorNote: reason
          ? `[Şef reddi] ${reason}`
          : "[Şef reddi] Kayıt düzeltilip yeniden gönderilmeli.",
      },
    });
    await tx.notification.create({
      data: {
        type: "ADIM_RED",
        title: `Adım reddedildi: ${step.workOrder.workOrderNo}`,
        message: `${step.name} adımı şef tarafından reddedildi${reason ? ` — ${reason}` : ""}. (Sipariş: ${step.workOrder.order.orderNo})`,
        channel: "UYGULAMA",
      },
    });
  });
  revalidatePath("/modul/is-emri");
  return { ok: true as const };
}

export async function recordScrapConsumption(formData: FormData) {
  const { session, scope } = await requireRole([...PRODUCTION_ROLES, "OPERATOR", "DEPO"]);

  const workOrderId = String(formData.get("workOrderId") ?? "");
  const materialId = String(formData.get("materialId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 0);
  const reason = String(formData.get("reason") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!workOrderId || !materialId) return { ok: false as const, error: "İş emri ve malzeme seçilmelidir." };
  if (!(quantity > 0)) return { ok: false as const, error: "Fire miktarı 0'dan büyük olmalıdır." };
  const reasonDef = SCRAP_REASONS.find((r) => r.value === reason);
  if (!reasonDef) return { ok: false as const, error: "Geçerli bir fire sebebi seçilmelidir." };
  if (reason === "DIGER" && !note) {
    return { ok: false as const, error: "'Diğer' seçildiğinde açıklama zorunludur." };
  }

  const wo = await prisma.workOrder.findFirst({
    where: { id: workOrderId, deletedAt: null, order: { isDemo: scope.isDemo } },
    include: { order: { select: { id: true, orderNo: true, customerId: true, supplierId: true } } },
  });
  if (!wo) return { ok: false as const, error: "İş emri bulunamadı." };

  const material = await prisma.material.findFirst({
    where: { id: materialId, isDemo: scope.isDemo, deletedAt: null },
  });
  if (!material) return { ok: false as const, error: "Malzeme bulunamadı." };
  if (material.currentStock < quantity - 0.0001) {
    return {
      ok: false as const,
      error: `Yetersiz stok: ${material.name} — depoda ${material.currentStock} ${material.unit}, fire girişi ${quantity}.`,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.stockMovement.create({
        data: {
          materialId,
          type: "CIKIS",
          quantity,
          unit: material.unit,
          note: `FİRE — ${reasonDef.label}${note ? ` · ${note}` : ""} (İş emri: ${wo.workOrderNo})`,
          orderId: wo.order.id,
          customerId: wo.order.customerId,
          supplierId: wo.order.supplierId,
          referenceType: "FIRE",
          referenceId: wo.id,
          isDemo: scope.isDemo,
          createdById: session.id,
        },
      });

      await tx.material.update({
        where: { id: materialId },
        data: { currentStock: { decrement: quantity } },
      });

      await tx.auditLog.create({
        data: {
          userId: session.id,
          userName: session.fullName,
          userRole: session.role,
          action: "SCRAP_CONSUMPTION",
          resource: "WorkOrder",
          resourceId: wo.id,
          details: {
            materialId,
            materialName: material.name,
            quantity,
            unit: material.unit,
            reason: reasonDef.value,
            note: note || null,
            orderNo: wo.order.orderNo,
          },
        },
      });
    });

    revalidatePath("/modul/is-emri");
    revalidatePath(`/modul/is-emri/${workOrderId}`);
    revalidatePath("/modul/stok");
    revalidatePath("/modul/mrp-bom");
    return { ok: true as const };
  } catch (err: unknown) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Fire kaydı oluşturulamadı." };
  }
}

export async function cancelWorkOrder(id: string) {
  await requireRole([...PRODUCTION_ROLES]);
  
  const wo = await prisma.workOrder.findUnique({ where: { id } });
  if (!wo) return { ok: false, error: "İş emri bulunamadı." };

  await prisma.$transaction(async (tx) => {
    await tx.workOrder.update({
      where: { id },
      data: { status: "IPTAL" }
    });
    await revertOrderIfProductionCleared(tx, wo.orderId);
  });

  revalidatePath("/modul/is-emri");
  revalidatePath("/modul/siparis");
  return { ok: true };
}

export async function deleteWorkOrder(id: string) {
  const { session } = await requireRole(["ADMIN", "YONETIM"]);
  try {
    const wo = await prisma.workOrder.findUnique({ where: { id } });
    if (!wo) return { ok: false, error: "Bulunamadı" };

    await AuditService.softDelete(
      "WorkOrder",
      id,
      { id: session.id as string, name: ((session as any).name || (session as any).fullName) as string, role: session.role as string },
      { reason: "Kullanıcı isteğiyle silindi" }
    );

    await revertOrderIfProductionCleared(prisma, wo.orderId);

    revalidatePath("/modul/is-emri");
    revalidatePath("/modul/siparis");
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || "Silinemedi." };
  }
}

export async function deleteAllWorkOrdersForOrder(orderId: string) {
  const { session } = await requireRole(["ADMIN", "YONETIM"]);
  try {
    const wos = await prisma.workOrder.findMany({
      where: { orderId, deletedAt: null }
    });
    
    for (const wo of wos) {
      await AuditService.softDelete(
        "WorkOrder",
        wo.id,
        { id: session.id as string, name: ((session as any).name || (session as any).fullName) as string, role: session.role as string },
        { reason: "Siparişe ait tüm iş emirlerinin toplu silinmesi" }
      );
    }
    
    await revertOrderIfProductionCleared(prisma, orderId);

    revalidatePath("/modul/is-emri");
    revalidatePath("/modul/siparis");
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || "Toplu silme başarısız." };
  }
}

export async function addReworkStep(
  workOrderId: string,
  data: {
    name: string;
    machineId: string | null;
    employeeId: string | null;
    cause: string;
    note: string;
    estimatedMinutes: number | null;
  },
) {
  const { session } = await requireRole([...PRODUCTION_ROLES]);

  const name = data.name.trim();
  if (!name) return { ok: false as const, error: "Operasyon adı zorunludur." };
  if (!REWORK_CAUSES.some((c) => c.value === data.cause)) {
    return { ok: false as const, error: "Geçerli bir olay sebebi seçilmelidir." };
  }
  const note = data.note.trim();
  if (!note) return { ok: false as const, error: "Ne olduğu ve ne yapıldığı yazılmalıdır." };

  const wo = await prisma.workOrder.findFirst({
    where: { id: workOrderId, deletedAt: null },
    include: {
      steps: { select: { sequence: true } },
      order: { select: { id: true, orderNo: true } },
    },
  });
  if (!wo) return { ok: false as const, error: "İş emri bulunamadı." };
  if (wo.status === "IPTAL") return { ok: false as const, error: "İptal edilmiş iş emrine operasyon eklenemez." };

  const nextSequence = wo.steps.reduce((max, s) => Math.max(max, s.sequence), 0) + 1;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.routingStep.create({
        data: {
          workOrderId,
          sequence: nextSequence,
          name,
          machineId: data.machineId,
          employeeId: data.employeeId,
          estimatedMinutes: data.estimatedMinutes,
          status: "URETIMDE",
          isRework: true,
          reworkCause: data.cause,
          reworkNote: note,
        },
      });

      if (wo.status === "TAMAMLANDI") {
        await tx.workOrder.update({ where: { id: workOrderId }, data: { status: "URETIMDE" } });
      }

      await tx.auditLog.create({
        data: {
          userId: session.id,
          userName: session.fullName,
          userRole: session.role,
          action: "REWORK_STEP_ADDED",
          resource: "WorkOrder",
          resourceId: workOrderId,
          details: { workOrderNo: wo.workOrderNo, orderNo: wo.order.orderNo, name, cause: data.cause, note },
        },
      });

      await tx.notification.create({
        data: {
          type: "URETIM_MUDAHALE",
          title: `Düzeltme operasyonu eklendi: ${wo.workOrderNo}`,
          message: `${name} — ${reworkCause(data.cause)?.label ?? data.cause}. ${note} (Sipariş: ${wo.order.orderNo})`,
          channel: "UYGULAMA",
        },
      });
    });

    revalidatePath("/modul/is-emri");
    revalidatePath(`/modul/is-emri/${workOrderId}`);
    revalidatePath("/modul/siparis");
    return { ok: true as const };
  } catch (err: unknown) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Düzeltme operasyonu eklenemedi." };
  }
}
