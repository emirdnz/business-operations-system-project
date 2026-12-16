"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { STOCK_ROLES, ADMIN_ROLES } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { reqStr, optStr, nonNegNum, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { nextPrefixedCode } from "@/lib/next-code";
import { creatorLabel } from "@/lib/creator";
import { STOK_ACILIS } from "@/lib/stok-liste";

async function nextCode(category: string): Promise<string> {
  const prefix = category === "KESICI_TAKIM" ? "TAK-" : "SRF-";
  return nextPrefixedCode(prisma.material, prefix, { where: { category } });
}

const toolSchema = z.object({
  name: reqStr("Ad zorunludur.", 1, FIELD_LIMITS.NAME),
  category: optStr(FIELD_LIMITS.SHORT),
  unit: optStr(20),
  currentStock: nonNegNum(FIELD_LIMITS.QTY),
  criticalLevel: nonNegNum(FIELD_LIMITS.QTY),
  notes: optStr(FIELD_LIMITS.NOTES),
});

export async function createTool(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole([...STOCK_ROLES]);

  const parsed = toolSchema.safeParse({
    name: formData.get("name") ?? undefined,
    category: (formData.get("category") ?? undefined) || "KESICI_TAKIM",
    unit: (formData.get("unit") ?? undefined) || "adet",
    currentStock: formData.get("currentStock") ?? 0,
    criticalLevel: formData.get("criticalLevel") ?? 0,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { name, category, unit, currentStock, criticalLevel, notes } = parsed.data;

  const isDemo = isDemoUser(session);

  const code = await nextCode(category ?? "KESICI_TAKIM");
  await prisma.material.create({
    data: {
      code,
      name,
      category: category ?? "KESICI_TAKIM",
      unit: unit ?? "adet",
      currentStock,
      criticalLevel,
      notes: notes ?? null,
      createdByName: creatorLabel(session),
      isDemo,
      ...(currentStock > 0
        ? { movements: { create: { type: "GIRIS", quantity: currentStock, unit: unit ?? "adet", ...STOK_ACILIS, createdById: session.id, isDemo } } }
        : {}),
    },
  });

  revalidatePath("/modul/kesici-takim");
  return { ok: true };
}

export async function recordMovement(
  materialId: string,
  type: "GIRIS" | "CIKIS",
  quantity: number,
  note?: string,
): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole([...STOCK_ROLES]);
  if (!(quantity > 0)) return { ok: false, error: "Miktar 0'dan büyük olmalı." };
  if (quantity > FIELD_LIMITS.QTY) return { ok: false, error: "Miktar çok büyük." };
  const material = await prisma.material.findUnique({ where: { id: materialId } });
  if (!material) return { ok: false, error: "Malzeme bulunamadı." };

  const delta = type === "GIRIS" ? quantity : -quantity;
  const isDemo = isDemoUser(session);
  const safeNote = note && note.length > FIELD_LIMITS.NOTES ? note.slice(0, FIELD_LIMITS.NOTES) : note;

  const yazildi = await prisma.$transaction(async (tx) => {
    const r = await tx.material.updateMany({
      where: { id: materialId, ...(delta < 0 ? { currentStock: { gte: quantity } } : {}) },
      data: { currentStock: { increment: delta } },
    });
    if (r.count === 0) return false;
    await tx.stockMovement.create({
      data: { materialId, type, quantity, unit: material.unit, note: safeNote || null, createdById: session.id, isDemo },
    });
    return true;
  });
  if (!yazildi) {
    const tr = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
    return { ok: false, error: `Yetersiz stok: ${material.name} — depoda ${tr(material.currentStock)} ${material.unit}, çıkış ${tr(quantity)}.` };
  }

  revalidatePath("/modul/kesici-takim");
  revalidatePath("/modul/stok");
  return { ok: true };
}

const updateToolSchema = z.object({
  name: reqStr("Ad zorunludur.", 1, FIELD_LIMITS.NAME),
  category: optStr(FIELD_LIMITS.SHORT),
  unit: optStr(20),
  criticalLevel: nonNegNum(FIELD_LIMITS.QTY),
  notes: optStr(FIELD_LIMITS.NOTES),
});

export async function updateTool(
  id: string,
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  await requireRole([...STOCK_ROLES]);

  const parsed = updateToolSchema.safeParse({
    name: formData.get("name") ?? undefined,
    category: (formData.get("category") ?? undefined) || "KESICI_TAKIM",
    unit: (formData.get("unit") ?? undefined) || "adet",
    criticalLevel: formData.get("criticalLevel") ?? 0,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { name, category, unit, criticalLevel, notes } = parsed.data;

  await prisma.material.update({
    where: { id },
    data: {
      name,
      category: category ?? "KESICI_TAKIM",
      unit: unit ?? "adet",
      criticalLevel,
      notes: notes ?? null,
    },
  });

  revalidatePath("/modul/kesici-takim");
  return { ok: true };
}

export async function softDeleteTool(id: string) {
  try {
    await requireRole([...ADMIN_ROLES]);
    await prisma.material.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/modul/kesici-takim");
    return { ok: true, error: null };
  } catch (err: any) {
    return { ok: false, error: err.message || "Bir hata oluştu." };
  }
}
