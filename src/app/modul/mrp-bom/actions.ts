"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { AuditService } from "@/lib/services/audit-service";
import { nextPrefixedCode, codeNumber } from "@/lib/next-code";

type ComponentInput = { materialId: string; quantityPer: number };

async function nextBomCode(): Promise<string> {
  return nextPrefixedCode(prisma.bom, "REC-");
}

async function resolveOutputMaterialId(
  productName: string,
  orderId?: string | null,
): Promise<string | null> {
  const code = productName.split("—")[0].trim();
  if (code && code !== productName) {
    const byCode = await prisma.material.findFirst({
      where: { code, deletedAt: null },
      select: { id: true },
    });
    if (byCode) return byCode.id;
  }

  if (orderId) {
    const items = await prisma.orderItem.findMany({
      where: { orderId },
      select: { materialId: true, description: true },
    });
    const hit = items.find((i) => i.materialId && productName.includes(i.description));
    if (hit?.materialId) return hit.materialId;
  }

  const byName = await prisma.material.findFirst({
    where: { name: productName, category: "URUN", deletedAt: null },
    select: { id: true },
  });
  return byName?.id ?? null;
}

export async function createBom(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(editRolesForModule("mrp-bom"));
  const productName = String(formData.get("productName") ?? "").trim();
  if (!productName) return { ok: false, error: "Ürün adı zorunludur." };

  const outputQty = Number(formData.get("outputQty") ?? 1) || 1;

  let components: ComponentInput[] = [];
  try {
    components = JSON.parse(String(formData.get("components") ?? "[]"));
  } catch {
    return { ok: false, error: "Bileşenler okunamadı." };
  }
  components = components.filter((c) => c.materialId && c.quantityPer > 0);
  if (components.length === 0) return { ok: false, error: "En az bir malzeme bileşeni girilmeli." };

  try {
    const isDemo = isDemoUser(session);
    await prisma.bom.create({
      data: {
        code: await nextBomCode(),
        productName,
        description: String(formData.get("description") ?? "").trim() || null,
        outputQty,
        outputMaterialId: await resolveOutputMaterialId(productName),
        isDemo,
        components: {
          create: components.map((c) => ({ materialId: c.materialId, quantityPer: c.quantityPer })),
        },
      },
    });

    revalidatePath("/modul/mrp-bom");
    return { ok: true };
  } catch (err: any) {
    console.error("BOM Create Error:", err);
    return { ok: false, error: err.message || "Bilinmeyen bir hata oluştu." };
  }
}

export async function deleteBom(id: string): Promise<{ success: boolean; ok: boolean; error?: string }> {
  try {
    const { session } = await requireRole(editRolesForModule("mrp-bom"));
    
    await prisma.$transaction(async (tx) => {
      await tx.workOrder.updateMany({
        where: { bomId: id },
        data: {
          bomId: null,
          status: "BEKLIYOR"
        }
      });
      
      await tx.bom.update({
        where: { id },
        data: { deletedAt: new Date(), deletedBy: session.id as string },
      });
      
      await tx.auditLog.create({
        data: {
          userId: session.id as string,
          userName: ((session as any).name || (session as any).fullName) as string,
          userRole: session.role as string,
          action: "HARD_DELETE",
          resource: "Bom",
          resourceId: id,
          details: { reason: "Transaction ile kalıcı silindi ve bağlar koparıldı" }
        }
      });
    });

    revalidatePath("/modul/mrp-bom");
    revalidatePath("/modul/siparis");
    return { success: true, ok: true };
  } catch (err: any) {
    console.error("deleteBom Transaction Error:", err);
    return { success: false, ok: false, error: err.message || "BOM silinirken veritabanı hatası oluştu." };
  }
}

export async function restoreBomAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(["ADMIN"]);
  
  try {
    await AuditService.restore(
      "Bom",
      id,
      { id: session.id as string, name: ((session as any).name || (session as any).fullName) as string, role: session.role as string },
      { reason: "Sistem yöneticisi tarafından geri getirildi" }
    );
    revalidatePath("/modul/mrp-bom");
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function createPurchaseRequestForShortfall(materialId: string, shortfall: number) {
  await requireRole(editRolesForModule("mrp-bom"));
  const material = await prisma.material.findUnique({ where: { id: materialId } });
  if (!material) return { ok: false, error: "Malzeme bulunamadı." };

  await prisma.purchaseRequest.create({
    data: {
      materialId: material.id,
      qty: Math.ceil(shortfall),
      department: "Üretim (MRP)",
      cost: 0,
      priority: "Acil",
      status: "Onay Bekliyor",
    },
  });

  revalidatePath("/modul/mrp-bom");
  revalidatePath("/modul/satin-alma");
  return { ok: true };
}

export type BomPayload = {
  productName: string;
  outputQty: number;
  description: string;
  orderId?: string;
  components: ComponentInput[];
};

export async function createMultipleBoms(payloads: BomPayload[]): Promise<{ ok: boolean; error?: string }> {
  try {
    const { session } = await requireRole(editRolesForModule("mrp-bom"));
    const isDemo = isDemoUser(session);

    const validPayloads = payloads.filter((p) => {
      if (!p.productName) return false;
      const components = p.components.filter((c) => c.materialId && c.quantityPer > 0);
      if (components.length === 0) return false;
      return true;
    });

    if (validPayloads.length === 0) return { ok: true };

    const firstNo = codeNumber(await nextBomCode());

    const outputMaterialIds = await Promise.all(
      validPayloads.map((p) => resolveOutputMaterialId(p.productName, p.orderId)),
    );

    await prisma.$transaction(
      validPayloads.map((p, index) => {
        const components = p.components.filter((c) => c.materialId && c.quantityPer > 0);
        const code = `REC-${String(firstNo + index).padStart(3, "0")}`;

        return prisma.bom.create({
          data: {
            code,
            productName: p.productName,
            description: p.description || null,
            outputQty: p.outputQty || 1,
            outputMaterialId: outputMaterialIds[index],
            isDemo,
            orderId: p.orderId,
            components: {
              create: components.map((c) => ({ materialId: c.materialId, quantityPer: c.quantityPer })),
            },
          },
        });
      })
    );

    revalidatePath("/modul/mrp-bom");
    return { ok: true };
  } catch (err: any) {
    console.error("Multi BOM Create Error:", err);
    return { ok: false, error: err.message || "Bilinmeyen bir hata olustu." };
  }
}

export async function linkBomToOrder(bomId: string, orderId: string) {
  await requireRole(editRolesForModule("mrp-bom"));
  try {
    await prisma.bom.update({ where: { id: bomId }, data: { orderId } });
    revalidatePath("/modul/mrp-bom");
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message };
  }
}

export async function updateBom(id: string, data: BomPayload) {
  await requireRole(editRolesForModule("mrp-bom"));
  try {
    const outputMaterialId = await resolveOutputMaterialId(data.productName, data.orderId);
    await prisma.$transaction(async (tx) => {
      await tx.bom.update({
        where: { id },
        data: {
          productName: data.productName,
          description: data.description,
          outputQty: data.outputQty,
          outputMaterialId,
        },
      });
      await tx.bomComponent.deleteMany({ where: { bomId: id } });
      if (data.components.length > 0) {
        await tx.bomComponent.createMany({
          data: data.components.map((c) => ({
            bomId: id,
            materialId: c.materialId,
            quantityPer: c.quantityPer,
          })),
        });
      }
    });
    revalidatePath("/modul/mrp-bom");
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message };
  }
}
