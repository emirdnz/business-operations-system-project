"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { moneyDec, moneyNum } from "@/lib/money";
import { requireRole, requireScope } from "@/lib/auth";
import { PRODUCTION_ROLES } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { createMaintenanceSchema, parseForm } from "@/lib/validation";
import { MACHINE_STATUS } from "@/lib/constants";
import { gunBasiUtc, TR_SAAT_FARKI } from "@/lib/gun-araligi";
import { makineParkinaEkle } from "@/lib/makine-demirbas";

export async function deleteMachine(id: string) {
  const { session } = await requireRole([...PRODUCTION_ROLES]);
  if (session.role !== "ADMIN") {
    return { ok: false as const, error: "Makineyi yalnızca ADMIN silebilir." };
  }
  await prisma.machine.update({
    where: { id },
    data: { deletedAt: new Date(), deletedBy: session.id },
  });
  revalidatePath("/modul/makine-bakim");
  return { ok: true };
}

export async function createMaintenance(formData: FormData) {
  const { session: authSession } = await requireRole([...PRODUCTION_ROLES]);
  const isDemo = isDemoUser(authSession);
  const parsed = parseForm(createMaintenanceSchema, {
    machineId: String(formData.get("machineId") ?? ""),
    type: String(formData.get("type") ?? "PLANLI"),
    description: String(formData.get("description") ?? ""),
    downtimeHours: Number(formData.get("downtimeHours") ?? 0),
    cost: Number(formData.get("cost") ?? 0),
    technician: String(formData.get("technician") ?? "") || undefined,
    partsReplaced: String(formData.get("partsReplaced") ?? "") || undefined,
    date: String(formData.get("date") ?? "") || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const d = parsed.data;
  const date = d.date ? new Date(d.date) : new Date();
  await prisma.maintenanceRecord.create({
    data: {
      machineId: d.machineId,
      type: d.type,
      date,
      description: d.description,
      downtimeHours: d.downtimeHours,
      cost: moneyDec(d.cost),
      technician: d.technician ?? null,
      partsReplaced: d.partsReplaced ?? null,
      isDemo,
    },
  });

  const trBugun = gunBasiUtc(new Date(Date.now() + TR_SAAT_FARKI * 3600_000));
  const trYarin = new Date(trBugun.getTime() + 24 * 3600_000);
  if (date >= trBugun && date < trYarin) {
    await prisma.machine.update({ where: { id: d.machineId }, data: { status: d.type === "ARIZA" ? "ARIZALI" : "BAKIMDA" } });
  }

  revalidatePath("/modul/makine-bakim");
  return { ok: true };
}

export async function updateMachineStatus(id: string, status: string) {
  await requireRole([...PRODUCTION_ROLES]);
  if (!MACHINE_STATUS.some((s) => s.value === status)) return { ok: false, error: "Geçersiz makine durumu." };
  await prisma.machine.update({ where: { id }, data: { status } });
  revalidatePath("/modul/makine-bakim");
  return { ok: true };
}

export async function importMachinesFromFixtures(fixtureIds: string[]) {
  const { session: authSession } = await requireRole([...PRODUCTION_ROLES]);
  const isDemo = isDemoUser(authSession);
  const fixtures = await prisma.fixture.findMany({
    where: { id: { in: fixtureIds }, isDemo, deletedAt: null },
  });

  if (fixtures.length === 0) return { ok: false, error: "Seçilen demirbaş bulunamadı.", count: 0 };

  let count = 0;
  for (const f of fixtures) {
    if (await makineParkinaEkle(prisma, f, isDemo)) count += 1;
  }

  revalidatePath("/modul/makine-bakim");
  if (count === 0) return { ok: false, error: "Bu kodlar Makine Parkı'nda zaten kullanılıyor.", count };
  return { ok: true, count };
}

export async function getMachineMaintenanceHistory(machineId: string) {
  await requireScope();
  const records = await prisma.maintenanceRecord.findMany({
    where: { machineId, deletedAt: null },
    orderBy: { date: "desc" },
  });
  return records.map((r) => ({
    id: r.id,
    type: r.type,
    date: r.date.toISOString(),
    description: r.description,
    downtimeHours: r.downtimeHours,
    cost: moneyNum(r.cost),
    technician: r.technician,
    partsReplaced: r.partsReplaced,
  }));
}

export async function deleteMaintenanceRecord(id: string) {
  const { session: authSession } = await requireRole([...PRODUCTION_ROLES]);
  await prisma.maintenanceRecord.update({ where: { id }, data: { deletedAt: new Date() } });
  revalidatePath("/modul/makine-bakim");
  return { ok: true };
}
