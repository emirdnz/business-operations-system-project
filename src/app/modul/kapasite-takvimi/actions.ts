"use server";

import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assertMachineAvailable } from "@/lib/capacity";

export async function createShiftAssignment(formData: FormData) {
  await requireRole(editRolesForModule("kapasite-takvimi"));
  
  const employeeId = String(formData.get("employeeId") ?? "") || null;
  const machineId = String(formData.get("machineId") ?? "") || null;
  const workOrderId = String(formData.get("workOrderId") ?? "") || null;
  const shiftTemplateId = String(formData.get("shiftTemplateId") ?? "");
  const dateVal = String(formData.get("date") ?? "");
  const plannedNetMinutes = Number(formData.get("plannedNetMinutes") ?? 0) || null;
  const note = String(formData.get("note") ?? "") || null;

  if (!shiftTemplateId) {
    return { ok: false, error: "Vardiya şablonu seçilmelidir." };
  }
  if (!dateVal) {
    return { ok: false, error: "Tarih zorunludur." };
  }

  const date = new Date(dateVal);
  date.setHours(12, 0, 0, 0);

  if (machineId) {
    const existing = await prisma.shiftAssignment.findMany({
      where: { machineId, date, shiftTemplateId, status: { not: "IPTAL" } },
    });
    const block = assertMachineAvailable(machineId, date, shiftTemplateId, existing);
    if (!block.ok) return block;
  }

  await prisma.shiftAssignment.create({
    data: {
      date,
      shiftTemplateId,
      employeeId,
      machineId,
      workOrderId,
      plannedNetMinutes,
      note,
      status: "PLANLI",
    },
  });

  revalidatePath("/modul/kapasite-takvimi");
  revalidatePath("/modul/vardiya-izin");
  return { ok: true };
}

export async function deleteShiftAssignment(id: string) {
  const { session } = await requireRole(editRolesForModule("kapasite-takvimi"));
  if (session.role !== "ADMIN" && session.role !== "YONETIM") {
    throw new Error("Yetkisiz işlem.");
  }
  await prisma.shiftAssignment.delete({ where: { id } });

  revalidatePath("/modul/kapasite-takvimi");
  revalidatePath("/modul/vardiya-izin");
}

export const createShift = createShiftAssignment;
export const deleteShift = deleteShiftAssignment;
