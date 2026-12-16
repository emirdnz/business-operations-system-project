"use server";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { z } from "zod";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { reqStr, optStr, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";

const taxScheduleSchema = z.object({
  name: reqStr("Vergi/Beyanname adı zorunludur.", 1, FIELD_LIMITS.NAME),
  dueDate: reqStr("Vade tarihi zorunludur.", 1, 20),
  amount: z.coerce.number().positive("Tutar 0'dan büyük olmalı.").max(FIELD_LIMITS.MONEY),
  status: optStr(FIELD_LIMITS.SHORT),
  notes: optStr(FIELD_LIMITS.NOTES),
});

export async function createTaxSchedule(formData: FormData) {
  const { scope } = await requireRole([...FINANCE_ROLES]);

  const parsed = taxScheduleSchema.safeParse({
    name: formData.get("name") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
    amount: (formData.get("amount") ?? undefined) ?? "0",
    status: (formData.get("status") ?? undefined) || "Ödenmedi",
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { name, dueDate, amount, status, notes } = parsed.data;

  await prisma.taxSchedule.create({
    data: {
      name,
      dueDate: new Date(dueDate),
      amount,
      status,
      notes: notes ?? null,
      isDemo: scope.isDemo,
    },
  });

  revalidatePath("/modul/sgk-vergi");
  return { ok: true };
}

export async function deleteTaxSchedule(id: string, formData?: FormData) {
  const { session } = await requireRole([...FINANCE_ROLES]);
  if (session.role !== "ADMIN") throw new Error("Sadece ADMIN silebilir.");
  await prisma.taxSchedule.delete({
    where: { id },
  });

  revalidatePath("/modul/sgk-vergi");
}

export async function toggleTaxStatus(id: string, formData?: FormData) {
  await requireRole([...FINANCE_ROLES]);
  const tax = await prisma.taxSchedule.findUnique({
    where: { id },
  });
  if (!tax) return;

  const newStatus = tax.status === "Ödendi" ? "Ödenmedi" : "Ödendi";
  await prisma.taxSchedule.update({
    where: { id },
    data: { status: newStatus },
  });

  revalidatePath("/modul/sgk-vergi");
}

