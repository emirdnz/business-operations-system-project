"use server";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { z } from "zod";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { reqStr, optStr, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";

const complaintSchema = z.object({
  customerId: optStr(FIELD_LIMITS.SHORT),
  orderId: optStr(FIELD_LIMITS.SHORT),
  issue: reqStr("Şikayet nedeni zorunludur.", 1, FIELD_LIMITS.DESCRIPTION),
  quantity: z.coerce.number().positive("Miktar 0'dan büyük olmalı.").max(FIELD_LIMITS.QTY),
  status: optStr(FIELD_LIMITS.SHORT),
  actionTaken: optStr(FIELD_LIMITS.DESCRIPTION),
});

export async function createComplaint(formData: FormData) {
  await requireRole(editRolesForModule("sikayet-iade"));
  const parsed = complaintSchema.safeParse({
    customerId: formData.get("customerId") ?? undefined,
    orderId: formData.get("orderId") ?? undefined,
    issue: formData.get("issue") ?? undefined,
    quantity: (formData.get("quantity") ?? undefined) ?? "0",
    status: (formData.get("status") ?? undefined) || "İncelemede",
    actionTaken: formData.get("actionTaken") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { customerId, orderId, issue, quantity, status, actionTaken } = parsed.data;

  await prisma.complaint.create({
    data: {
      customerId: customerId || null,
      orderId: orderId || null,
      issue,
      quantity,
      status,
      actionTaken: actionTaken || null,
    },
  });

  revalidatePath("/modul/sikayet-iade");
  return { ok: true };
}

const COMPLAINT_STATUSES = ["İncelemede", "Çözüldü", "İade Kabul"] as const;

export async function updateComplaintStatus(id: string, status: string) {
  await requireRole(editRolesForModule("sikayet-iade"));
  if (!COMPLAINT_STATUSES.includes(status as (typeof COMPLAINT_STATUSES)[number])) {
    return { ok: false, error: "Geçersiz durum." };
  }
  await prisma.complaint.update({
    where: { id },
    data: { status },
  });

  revalidatePath("/modul/sikayet-iade");
  return { ok: true };
}

export async function deleteComplaint(id: string) {
  const { session } = await requireRole(editRolesForModule("sikayet-iade"));
  if (session.role !== "ADMIN") return { ok: false, error: "Sadece ADMIN silebilir." };
  await prisma.complaint.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/modul/sikayet-iade");
}
