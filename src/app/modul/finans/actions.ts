"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { moneyDec } from "@/lib/money";
import { computeDueDate } from "@/lib/payment-term";
import { createFinancialMovementSchema, parseForm } from "@/lib/validation";
import { isReservedPaymentCategory } from "@/lib/invoice-payment";
import { deleteCheckMovement, setCheckStatus } from "@/app/modul/cek-senet/actions";

export async function createFinancialMovement(formData: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);
  const parsed = parseForm(createFinancialMovementSchema, {
    direction: String(formData.get("direction") ?? "GELIR"),
    method: String(formData.get("method") ?? "VADELI"),
    category: String(formData.get("category") ?? "") || undefined,
    amount: Number(formData.get("amount") ?? 0),
    currency: String(formData.get("currency") ?? "TRY"),
    description: String(formData.get("description") ?? "") || undefined,
    date: String(formData.get("date") ?? "") || undefined,
    dueDate: String(formData.get("dueDate") ?? "") || undefined,
    settled: formData.get("settled") === "on" || formData.get("settled") === "true",
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const d = parsed.data;

  if (isReservedPaymentCategory(d.category)) {
    return {
      ok: false,
      error:
        "Fatura tahsilatı bu ekrandan girilemez. İlgili faturanın detay ekranındaki Ödemeler bölümünü kullanın.",
    };
  }
  const partyStr = String(formData.get("party") ?? "");
  let customerId: string | null = null;
  let supplierId: string | null = null;

  if (partyStr) {
    const sep = partyStr.indexOf("_");
    const ptype = sep > -1 ? partyStr.slice(0, sep) : "";
    const pid = sep > -1 ? partyStr.slice(sep + 1) : "";

    if (ptype === "MÜŞTERİ" && pid) {
      const c = await prisma.customer.findFirst({
        where: { id: pid, deletedAt: null, isDemo: scope.isDemo },
        select: { id: true },
      });
      if (!c) return { ok: false, error: "Seçilen müşteri bulunamadı." };
      customerId = c.id;
    } else if (ptype === "TEDARİKÇİ" && pid) {
      const s = await prisma.supplier.findFirst({
        where: { id: pid, deletedAt: null, isDemo: scope.isDemo },
        select: { id: true },
      });
      if (!s) return { ok: false, error: "Seçilen tedarikçi bulunamadı." };
      supplierId = s.id;
    }
  }

  const baseDate = d.date ? new Date(d.date) : new Date();
  let dueDate: Date | null = d.dueDate ? new Date(d.dueDate) : null;
  if (!dueDate && ["VADELI", "CEK", "SENET"].includes(d.method)) {
    const party = customerId
      ? await prisma.customer.findUnique({
          where: { id: customerId },
          select: { paymentTermType: true, paymentTermDays: true, paymentTermDayOfMonth: true, paymentTermMonths: true, paymentTermWeek: true, paymentTermWeekday: true },
        })
      : supplierId
        ? await prisma.supplier.findUnique({
            where: { id: supplierId },
            select: { paymentTermType: true, paymentTermDays: true, paymentTermDayOfMonth: true, paymentTermMonths: true, paymentTermWeek: true, paymentTermWeekday: true },
          })
        : null;
    if (party) dueDate = computeDueDate(baseDate, party);
  }

  const bankAccountIdStr = String(formData.get("bankAccountId") ?? "");
  const bankAccountId = (d.method === "BANKA" && bankAccountIdStr) ? bankAccountIdStr : null;

  await prisma.financialMovement.create({
    data: {
      direction: d.direction,
      method: d.method,
      category: d.category ?? null,
      amount: moneyDec(d.amount),
      currency: d.currency,
      description: d.description ?? null,
      date: baseDate,
      dueDate,
      settled: d.settled,
      settledDate: d.settled ? new Date() : null,
      customerId,
      supplierId,
      bankAccountId,
      createdById: session?.id ?? null,
      isDemo: scope.isDemo,
    },
  });

  revalidatePath("/modul/finans");
  return { ok: true };
}

export async function toggleSettled(id: string) {
  const { scope } = await requireRole([...FINANCE_ROLES]);
  const mv = await prisma.financialMovement.findFirst({
    where: { id, deletedAt: null, isDemo: scope.isDemo },
    select: { settled: true, method: true, direction: true },
  });
  if (!mv) return { ok: false, error: "Hareket bulunamadı." };
  const next = !mv.settled;

  if (mv.method === "CEK" || mv.method === "SENET") {
    if (!next) {
      return { ok: false, error: "Çek/senet tahsilatı Çek/Senet ekranından geri alınır (onay ister)." };
    }
    const res = await setCheckStatus(id, mv.direction === "GIDER" ? "Ödendi" : "Tahsil Edildi");
    if (!res.ok) return { ok: false, error: res.error };
    revalidatePath("/modul/finans");
    return { ok: true, settled: true, muhasebeUyarisi: res.muhasebeUyarisi };
  }

  await prisma.financialMovement.update({
    where: { id },
    data: { settled: next, settledDate: next ? new Date() : null },
  });
  revalidatePath("/modul/finans");
  return { ok: true, settled: next };
}

export async function deleteFinancialMovement(id: string) {
  const { session } = await requireRole([...FINANCE_ROLES]);
  if (session.role !== "ADMIN") return { ok: false, error: "Sadece ADMIN silebilir." };
  const bagli = await prisma.financialMovement.findFirst({
    where: { id, invoicePaymentId: { not: null } },
    select: { id: true },
  });
  if (bagli) return { ok: false, error: "Bu hareket bir fatura ödemesi; faturanın Ödemeler bölümünden silin." };
  const evrak = await prisma.financialMovement.findFirst({
    where: { id, OR: [{ method: { in: ["CEK", "SENET"] } }, { ciroKaynakId: { not: null } }] },
    select: { id: true },
  });
  if (evrak) return deleteCheckMovement(id);
  await prisma.financialMovement.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  revalidatePath("/modul/finans");
}
