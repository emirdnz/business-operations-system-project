"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";

type ActionResult = { ok: true } | { ok: false; error: string };

export async function addLeave(formData: FormData): Promise<ActionResult> {
  await requireRole(editRolesForModule("personel"));

  const employeeId = String(formData.get("employeeId") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "").trim();
  const endDate = String(formData.get("endDate") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!employeeId || !startDate || !endDate) {
    return { ok: false, error: "Tarihler zorunlu." };
  }
  if (new Date(endDate) < new Date(startDate)) {
    return { ok: false, error: "Bitiş tarihi başlangıçtan önce olamaz." };
  }

  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, isDemo: true },
  });
  if (!employee) return { ok: false, error: "Personel bulunamadı." };

  await prisma.employeeLeave.create({
    data: {
      employeeId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason: reason || null,
      isDemo: employee.isDemo,
    },
  });
  revalidatePath(`/modul/personel/${employeeId}`);
  revalidatePath("/modul/personel/puantaj");
  return { ok: true };
}

export async function addAdvance(formData: FormData): Promise<ActionResult> {
  await requireRole(editRolesForModule("personel"));

  const employeeId = String(formData.get("employeeId") ?? "").trim();
  const dateStr = String(formData.get("date") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const reason = String(formData.get("reason") ?? "").trim();

  if (!employeeId || !dateStr) return { ok: false, error: "Tarih zorunlu." };
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Geçerli tutar girin." };

  const date = new Date(dateStr);

  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, fullName: true, isDemo: true },
  });
  if (!employee) return { ok: false, error: "Personel bulunamadı." };

  await prisma.$transaction(async (tx) => {
    await tx.employeeAdvance.create({
      data: {
        employeeId,
        date,
        amount,
        reason: reason || null,
        isDemo: employee.isDemo,
      },
    });

    await tx.financialMovement.create({
      data: {
        direction: "GIDER",
        method: "BANKA",
        category: "Personel Avans",
        amount,
        description: `${employee.fullName} - Avans: ${reason || "—"}`,
        date,
        settled: true,
        settledDate: date,
        isDemo: employee.isDemo,
      },
    });
  });

  revalidatePath(`/modul/personel/${employeeId}`);
  revalidatePath("/modul/maas-avans");
  revalidatePath("/modul/finans");
  return { ok: true };
}

export async function addOvertime(formData: FormData): Promise<ActionResult> {
  await requireRole(editRolesForModule("personel"));

  const employeeId = String(formData.get("employeeId") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const regularHours = Number(formData.get("regularHours")) || 8;
  const hours = Number(formData.get("hours")) || 0;
  const reason = String(formData.get("reason") ?? "").trim();

  if (!employeeId || !date) return { ok: false, error: "Tarih zorunlu." };

  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, isDemo: true },
  });
  if (!employee) return { ok: false, error: "Personel bulunamadı." };

  await prisma.employeeOvertime.create({
    data: {
      employeeId,
      date: new Date(date),
      regularHours,
      hours,
      reason: reason || null,
      isDemo: employee.isDemo,
    },
  });
  revalidatePath(`/modul/personel/${employeeId}`);
  return { ok: true };
}

export async function addSalary(formData: FormData): Promise<ActionResult> {
  const { session } = await requireRole(editRolesForModule("personel"));

  const employeeId = String(formData.get("employeeId") ?? "").trim();
  const period = String(formData.get("period") ?? "").trim();
  const grossAmount = Number(formData.get("amount"));
  const advanceIds = String(formData.get("advanceIds") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!employeeId || !period) return { ok: false, error: "Dönem zorunlu." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return { ok: false, error: "Dönem ay ve yıl olarak seçilmeli (örn. 2026-11)." };
  if (!Number.isFinite(grossAmount) || grossAmount <= 0) return { ok: false, error: "Geçerli tutar girin." };

  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, fullName: true, isDemo: true },
  });
  if (!employee) return { ok: false, error: "Personel bulunamadı." };

  const { start, end } = periodRange(period);
  const deducted = advanceIds.length
    ? await prisma.employeeAdvance.findMany({
        where: { id: { in: advanceIds }, employeeId, isDemo: employee.isDemo, date: { gte: start, lt: end } },
        select: { amount: true },
      })
    : [];
  const deduction = deducted.reduce((s, a) => s + Number(a.amount), 0);
  const amount = Math.round((grossAmount - deduction) * 100) / 100;
  if (amount < 0) return { ok: false, error: "Düşülen avanslar maaştan büyük — ödenecek tutar sıfırın altında." };

  const mevcut = await prisma.employeeSalary.findFirst({
    where: { employeeId, period, isDemo: employee.isDemo },
    select: { amount: true, createdAt: true },
  });
  if (mevcut) {
    return {
      ok: false,
      error:
        `${employee.fullName} için ${period} dönemi maaşı zaten kayıtlı ` +
        `(${Number(mevcut.amount).toLocaleString("tr-TR")} TL ödendi). ` +
        `Düzeltme gerekiyorsa önce mevcut kaydı ele alın.`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.employeeSalary.create({
      data: {
        employeeId,
        period,
        amount,
        isDemo: employee.isDemo,
      },
    });

    if (amount > 0) {
      await tx.financialMovement.create({
        data: {
          direction: "GIDER",
          method: "BANKA",
          category: "Personel Maaş",
          amount,
          description: `${employee.fullName} - Maaş: ${period}${
            deduction > 0
              ? ` (maaş ${grossAmount.toLocaleString("tr-TR")} TL − avans ${deduction.toLocaleString("tr-TR")} TL)`
              : ""
          }`,
          date: new Date(),
          settled: true,
          settledDate: new Date(),
          isDemo: employee.isDemo,
          createdById: session.id,
        },
      });
    }
  });

  revalidatePath(`/modul/personel/${employeeId}`);
  revalidatePath("/modul/maas-avans");
  revalidatePath("/modul/finans");
  return { ok: true };
}

function periodRange(period: string): { start: Date; end: Date } {
  const [y, m] = period.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) };
}

export type PayrollContext = {
  advances: { id: string; date: string; amount: number; reason: string | null }[];
  overtimeHours: number;
  regularHours: number;
  existingSalary: { amount: number; createdAt: string } | null;
};

export async function getPayrollContext(employeeId: string, period: string): Promise<PayrollContext | null> {
  const { session } = await requireRole(editRolesForModule("personel"));
  if (!employeeId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return null;
  const { isDemo } = demoFilter(session);
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, deletedAt: null, isDemo },
    select: { isDemo: true },
  });
  if (!employee) return null;
  const { start, end } = periodRange(period);
  const [advances, overtime, salary] = await Promise.all([
    prisma.employeeAdvance.findMany({
      where: { employeeId, isDemo: employee.isDemo, date: { gte: start, lt: end } },
      orderBy: { date: "asc" },
      select: { id: true, date: true, amount: true, reason: true },
    }),
    prisma.employeeOvertime.findMany({
      where: { employeeId, isDemo: employee.isDemo, date: { gte: start, lt: end } },
      select: { hours: true, regularHours: true },
    }),
    prisma.employeeSalary.findFirst({
      where: { employeeId, period, isDemo: employee.isDemo },
      select: { amount: true, createdAt: true },
    }),
  ]);
  return {
    advances: advances.map((a) => ({ id: a.id, date: a.date.toISOString(), amount: Number(a.amount), reason: a.reason })),
    overtimeHours: overtime.reduce((s, o) => s + Number(o.hours || 0), 0),
    regularHours: overtime.reduce((s, o) => s + Number(o.regularHours || 0), 0),
    existingSalary: salary ? { amount: Number(salary.amount), createdAt: salary.createdAt.toISOString() } : null,
  };
}
