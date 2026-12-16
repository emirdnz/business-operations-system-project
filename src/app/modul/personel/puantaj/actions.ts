"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";

export async function addShift(formData: FormData) {
  const { session, scope } = await requireRole(editRolesForModule("personel"));

  const employeeId = formData.get("employeeId") as string;
  const machineId = (formData.get("machineId") as string) || null;
  const shiftTemplateId = formData.get("shiftTemplateId") as string;
  const dateStr = formData.get("date") as string;
  const plannedNetMinutes = Number(formData.get("plannedNetMinutes") ?? 0) || null;
  const note = (formData.get("note") as string) || null;

  if (!employeeId || !shiftTemplateId || !dateStr) {
    return { ok: false, error: "Personel, vardiya şablonu ve tarih zorunludur." };
  }

  const date = new Date(dateStr);
  date.setHours(12, 0, 0, 0);

  try {
    await prisma.shiftAssignment.create({
      data: {
        date,
        shiftTemplateId,
        employeeId,
        machineId,
        plannedNetMinutes,
        note,
        status: "PLANLI",
        isDemo: scope.isDemo,
      },
    });

    revalidatePath("/modul/personel/puantaj");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function createShiftTemplate(formData: FormData) {
  const { session, scope } = await requireRole(editRolesForModule("personel"));

  const name = formData.get("name") as string;
  const startTime = formData.get("startTime") as string;
  const endTime = formData.get("endTime") as string;

  if (!name || !startTime || !endTime) {
    return { ok: false, error: "Tüm alanları doldurunuz." };
  }

  const [sH, sM] = startTime.split(":").map(Number);
  const [eH, eM] = endTime.split(":").map(Number);

  const startTotalMins = sH * 60 + sM;
  let endTotalMins = eH * 60 + eM;

  let crossesMidnight = false;
  if (endTotalMins < startTotalMins) {
    crossesMidnight = true;
    endTotalMins += 24 * 60;
  }

  const grossMinutes = endTotalMins - startTotalMins;
  const netMinutes = grossMinutes;

  try {
    const code = name.toUpperCase().replace(/\s+/g, "_") + "_" + Date.now().toString().slice(-4);

    await prisma.shiftTemplate.create({
      data: {
        name,
        startTime,
        endTime,
        crossesMidnight,
        grossMinutes,
        netMinutes,
        code,
        isDemo: scope.isDemo,
      },
    });

    revalidatePath("/modul/personel/puantaj");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}
