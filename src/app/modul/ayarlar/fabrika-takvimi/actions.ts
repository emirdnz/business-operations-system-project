"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/roles";

function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

function grossMinutesBetween(start: string, end: string, crossesMidnight: boolean): number {
  const s = parseTimeToMinutes(start);
  const e = parseTimeToMinutes(end);
  if (crossesMidnight || e <= s) return 24 * 60 - s + e;
  return e - s;
}

export async function updateFactoryCalendar(formData: FormData) {
  await requireRole([...ADMIN_ROLES]);

  const saturdayWorking = formData.get("saturdayWorking") === "on";
  const sundayWorking = formData.get("sundayWorking") === "on";
  const timezone = String(formData.get("timezone") ?? "Europe/Istanbul");

  await prisma.factoryCalendar.upsert({
    where: { id: "default" },
    update: { saturdayWorking, sundayWorking, timezone },
    create: { id: "default", saturdayWorking, sundayWorking, timezone },
  });

  revalidatePath("/modul/ayarlar/fabrika-takvimi");
  revalidatePath("/modul/kapasite-takvimi");
  return { ok: true };
}

export async function saveShiftTemplate(formData: FormData) {
  await requireRole([...ADMIN_ROLES]);

  const id = String(formData.get("id") ?? "") || null;
  const code = String(formData.get("code") ?? "").toUpperCase().trim();
  const name = String(formData.get("name") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "");
  const endTime = String(formData.get("endTime") ?? "");
  const crossesMidnight = formData.get("crossesMidnight") === "on";
  const breakMinutes = Number(formData.get("breakMinutes") ?? 0) || 0;
  const sortOrder = Number(formData.get("sortOrder") ?? 0) || 0;

  if (!code || !name || !startTime || !endTime) {
    return { ok: false, error: "Kod, ad ve saatler zorunludur." };
  }

  const grossMinutes = grossMinutesBetween(startTime, endTime, crossesMidnight);
  const netMinutes = Math.max(0, grossMinutes - breakMinutes);

  if (id) {
    await prisma.shiftTemplate.update({
      where: { id },
      data: { code, name, startTime, endTime, crossesMidnight, grossMinutes, netMinutes, sortOrder },
    });
    if (breakMinutes > 0) {
      await prisma.shiftBreak.deleteMany({ where: { shiftTemplateId: id } });
      await prisma.shiftBreak.create({
        data: {
          shiftTemplateId: id,
          name: "Mola",
          startTime: "12:00",
          durationMinutes: breakMinutes,
        },
      });
    }
  } else {
    const created = await prisma.shiftTemplate.create({
      data: {
        code,
        name,
        startTime,
        endTime,
        crossesMidnight,
        grossMinutes,
        netMinutes,
        sortOrder,
        isActive: true,
      },
    });
    for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek++) {
      await prisma.shiftSchedule.create({
        data: { dayOfWeek, shiftTemplateId: created.id, isWorkingDay: dayOfWeek <= 5 },
      });
    }
    if (breakMinutes > 0) {
      await prisma.shiftBreak.create({
        data: {
          shiftTemplateId: created.id,
          name: "Mola",
          startTime: "12:00",
          durationMinutes: breakMinutes,
        },
      });
    }
  }

  revalidatePath("/modul/ayarlar/fabrika-takvimi");
  revalidatePath("/modul/kapasite-takvimi");
  return { ok: true };
}

export async function toggleShiftSchedule(shiftTemplateId: string, dayOfWeek: number, isWorkingDay: boolean) {
  await requireRole([...ADMIN_ROLES]);

  await prisma.shiftSchedule.upsert({
    where: { dayOfWeek_shiftTemplateId: { dayOfWeek, shiftTemplateId } },
    update: { isWorkingDay },
    create: { dayOfWeek, shiftTemplateId, isWorkingDay },
  });

  revalidatePath("/modul/ayarlar/fabrika-takvimi");
  revalidatePath("/modul/kapasite-takvimi");
  return { ok: true };
}

export async function addCalendarException(formData: FormData) {
  await requireRole([...ADMIN_ROLES]);

  const dateStr = String(formData.get("date") ?? "");
  const type = String(formData.get("type") ?? "TATIL");
  const note = String(formData.get("note") ?? "") || null;
  const isWorking = formData.get("isWorking") === "on";

  if (!dateStr) return { ok: false, error: "Tarih zorunludur." };

  const date = new Date(dateStr);
  date.setHours(12, 0, 0, 0);

  await prisma.calendarException.upsert({
    where: { date },
    update: { type, note, isWorking },
    create: { date, type, note, isWorking },
  });

  revalidatePath("/modul/ayarlar/fabrika-takvimi");
  revalidatePath("/modul/kapasite-takvimi");
  return { ok: true };
}

export async function deleteCalendarException(id: string) {
  await requireRole([...ADMIN_ROLES]);
  await prisma.calendarException.delete({ where: { id } });
  revalidatePath("/modul/ayarlar/fabrika-takvimi");
  revalidatePath("/modul/kapasite-takvimi");
  return { ok: true };
}

export async function deactivateShiftTemplate(id: string) {
  await requireRole([...ADMIN_ROLES]);
  await prisma.shiftTemplate.update({ where: { id }, data: { isActive: false } });
  revalidatePath("/modul/ayarlar/fabrika-takvimi");
  return { ok: true };
}
