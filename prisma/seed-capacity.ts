import { PrismaClient } from "@prisma/client";

export async function seedCapacityCalendar(prisma: PrismaClient) {
  await prisma.factoryCalendar.upsert({
    where: { id: "default" },
    update: {
      timezone: "Europe/Istanbul",
      saturdayWorking: false,
      sundayWorking: false,
    },
    create: {
      id: "default",
      timezone: "Europe/Istanbul",
      saturdayWorking: false,
      sundayWorking: false,
    },
  });

  const gunduz = await prisma.shiftTemplate.upsert({
    where: { code: "GUNDUZ" },
    update: {
      name: "Gündüz Vardiyası",
      startTime: "08:00",
      endTime: "18:00",
      crossesMidnight: false,
      grossMinutes: 600,
      netMinutes: 540,
      sortOrder: 1,
      isActive: true,
      isDemo: false,
    },
    create: {
      code: "GUNDUZ",
      name: "Gündüz Vardiyası",
      startTime: "08:00",
      endTime: "18:00",
      crossesMidnight: false,
      grossMinutes: 600,
      netMinutes: 540,
      sortOrder: 1,
      isActive: true,
      isDemo: false,
    },
  });

  await prisma.shiftBreak.deleteMany({ where: { shiftTemplateId: gunduz.id } });
  await prisma.shiftBreak.create({
    data: {
      shiftTemplateId: gunduz.id,
      name: "Öğle Molası",
      startTime: "12:00",
      durationMinutes: 60,
      isPaid: true,
    },
  });

  for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek++) {
    const isWorkingDay = dayOfWeek <= 5;
    await prisma.shiftSchedule.upsert({
      where: {
        dayOfWeek_shiftTemplateId: { dayOfWeek, shiftTemplateId: gunduz.id },
      },
      update: { isWorkingDay },
      create: { dayOfWeek, shiftTemplateId: gunduz.id, isWorkingDay },
    });
  }

  await prisma.costCalculationSettings.upsert({
    where: { id: "default" },
    update: { shiftCapacityMinutes: 540 },
    create: { id: "default", shiftCapacityMinutes: 540 },
  });

  return gunduz;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  const prisma = new PrismaClient();
  seedCapacityCalendar(prisma)
    .then((v) => {
      console.log(
        `Factory calendar ready: day shift (${v.startTime}-${v.endTime}, ` +
          `net ${v.netMinutes} min), Monday to Friday.`,
      );
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
