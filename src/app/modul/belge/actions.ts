"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule, PRODUCTION_ROLES } from "@/lib/roles";
import { reqStr, optStr, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";

const createDocumentSchema = z.object({
  name: reqStr("Belge adı zorunludur.", 1, FIELD_LIMITS.NAME),
  type: optStr(FIELD_LIMITS.SHORT),
  version: z.coerce.number().int().min(1).max(9999).default(1),
  filePath: optStr(FIELD_LIMITS.URL_PATH),
  customerId: optStr(FIELD_LIMITS.SHORT),
  orderId: optStr(FIELD_LIMITS.SHORT),
  notes: optStr(FIELD_LIMITS.NOTES),
});

export async function createDocument(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const { scope } = await requireRole(editRolesForModule("belge"));

  const parsed = createDocumentSchema.safeParse({
    name: formData.get("name") ?? undefined,
    type: formData.get("type") ?? undefined,
    version: (formData.get("version") ?? undefined) || 1,
    filePath: formData.get("filePath") ?? undefined,
    customerId: formData.get("customerId") ?? undefined,
    orderId: formData.get("orderId") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { name, type, version, filePath, customerId, orderId, notes } = parsed.data;

  await prisma.document.create({
    data: {
      name,
      type: type ?? "PDF",
      version,
      filePath: filePath ?? null,
      customerId: customerId ?? null,
      orderId: orderId ?? null,
      notes: notes ?? null,
      isDemo: scope.isDemo,
    },
  });

  revalidatePath("/modul/belge");
  return { ok: true };
}

export async function toggleApproved(id: string, approved: boolean) {
  await requireRole([...PRODUCTION_ROLES]);

  await prisma.document.update({ where: { id }, data: { approved } });
  revalidatePath("/modul/belge");
  return { ok: true };
}
