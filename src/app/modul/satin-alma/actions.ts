"use server";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { z } from "zod";
import { CURRENCY_CODES } from "@/lib/constants";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { nextPrefixedCode } from "@/lib/next-code";
import { reqStr, optStr, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";

const purchaseRequestSchema = z
  .object({
    materialId: optStr(FIELD_LIMITS.SHORT),
    itemName: optStr(FIELD_LIMITS.NAME),
    qty: z.coerce.number().positive("Miktar 0'dan büyük olmalı.").max(FIELD_LIMITS.QTY),
    department: reqStr("Departman zorunludur.", 1, FIELD_LIMITS.SHORT),
    cost: z.coerce.number().positive("Tutar 0'dan büyük olmalı.").max(FIELD_LIMITS.MONEY),
    currency: z.enum(CURRENCY_CODES, { error: "Geçersiz para birimi" }).default("TRY"),
    priority: optStr(FIELD_LIMITS.SHORT),
    status: optStr(FIELD_LIMITS.SHORT),
    note: optStr(FIELD_LIMITS.NOTES),
    supplierId: optStr(FIELD_LIMITS.SHORT),
    customerId: optStr(FIELD_LIMITS.SHORT),
  })
  .refine((d) => d.materialId || d.itemName, {
    message: "Malzeme veya Ürün Adı belirtilmelidir.",
    path: ["itemName"],
  });

export async function createPurchaseRequest(formData: FormData) {
  await requireRole(editRolesForModule("satin-alma"));
  const parsed = purchaseRequestSchema.safeParse({
    materialId: formData.get("materialId") ?? undefined,
    itemName: formData.get("itemName") ?? undefined,
    qty: formData.get("qty") ?? "0",
    department: formData.get("department") ?? undefined,
    cost: formData.get("cost") ?? "0",
    currency: formData.get("currency") || undefined,
    priority: (formData.get("priority") ?? undefined) || "Normal",
    status: (formData.get("status") ?? undefined) || "Onay Bekliyor",
    note: formData.get("note") ?? undefined,
    supplierId: formData.get("supplierId") ?? undefined,
    customerId: formData.get("customerId") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { materialId, itemName, qty, department, cost, currency, priority, status, note, supplierId, customerId } = parsed.data;

  const year = new Date().getFullYear();
  const requestNo = await nextPrefixedCode(prisma.purchaseRequest, `SAT-${year}-`, {
    field: "requestNo",
    pad: 4,
  });

  await prisma.purchaseRequest.create({
    data: {
      requestNo,
      materialId: materialId || null,
      itemName: itemName || null,
      qty,
      department,
      cost,
      currency,
      priority,
      status,
      note: note || null,
      supplierId: supplierId || null,
      customerId: customerId || null,
    },
  });

  revalidatePath("/modul/satin-alma");
  return { ok: true };
}

export async function deletePurchaseRequest(id: string, formData?: FormData) {
  const { session } = await requireRole(editRolesForModule("satin-alma"));
  if (session.role !== "ADMIN") return { ok: false as const, error: "Talebi yalnız ADMIN silebilir." };
  await prisma.purchaseRequest.update({
    where: { id },
    data: { deletedAt: new Date(), deletedBy: session.id },
  });

  revalidatePath("/modul/satin-alma");
  return { ok: true as const };
}

export async function updatePurchaseRequest(id: string, formData: FormData) {
  await requireRole(editRolesForModule("satin-alma"));
  const parsed = purchaseRequestSchema.safeParse({
    materialId: formData.get("materialId") ?? undefined,
    itemName: formData.get("itemName") ?? undefined,
    qty: formData.get("qty") ?? "0",
    department: formData.get("department") ?? undefined,
    cost: formData.get("cost") ?? "0",
    currency: formData.get("currency") || undefined,
    priority: (formData.get("priority") ?? undefined) || "Normal",
    status: (formData.get("status") ?? undefined) || "Onay Bekliyor",
    note: formData.get("note") ?? undefined,
    supplierId: formData.get("supplierId") ?? undefined,
    customerId: formData.get("customerId") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { materialId, itemName, qty, department, cost, currency, priority, status, note, supplierId, customerId } = parsed.data;

  await prisma.purchaseRequest.update({
    where: { id },
    data: {
      materialId: materialId || null,
      itemName: itemName || null,
      qty,
      department,
      cost,
      currency,
      priority,
      status,
      note: note || null,
      supplierId: supplierId || null,
      customerId: customerId || null,
    },
  });

  revalidatePath("/modul/satin-alma");
  return { ok: true };
}
