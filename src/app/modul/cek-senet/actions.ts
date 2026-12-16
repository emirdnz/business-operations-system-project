"use server";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { z } from "zod";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { optStr, dateOpt, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { getAuditActor } from "@/lib/audit-context";
import { fmtMoney, moneyNum, rateDec } from "@/lib/money";
import { TEDARIKCI_BORC_TIPLERI } from "@/lib/fatura-yonu";
import { sonrakiDurumlar, baslangicDurumu, KAPANIS_DURUMLARI } from "@/lib/cek-durum";
import { INVOICE_PAYMENT_CATEGORY, recalcInvoicePaymentStatus } from "@/lib/invoice-payment";
import { CIRO_METHODS } from "@/lib/finance-balance";
import { CIRO_EDILDI } from "@/lib/cari-etki";
import { syncOdemeFisi } from "@/lib/odeme-fis";

const amountField = z
  .string()
  .transform((s) => parseFloat(s.replace(",", ".")))
  .refine((n) => Number.isFinite(n) && n > 0, "Geçerli bir tutar girmelisiniz.")
  .refine((n) => n <= FIELD_LIMITS.MONEY, "Tutar çok büyük.");

const checkSchema = z.object({
  method: z.enum(["CEK", "SENET"]).default("CEK"),
  direction: z.enum(["GELIR", "GIDER"]).default("GELIR"),
  description: optStr(FIELD_LIMITS.DESCRIPTION),
  dueDate: dateOpt(),
  amount: amountField,
  serialNo: optStr(FIELD_LIMITS.SHORT),
  party: optStr(FIELD_LIMITS.NAME),
  currency: z.enum(["TRY", "USD", "EUR"]).default("TRY"),
  exchangeRate: z.coerce.number().min(0, "Kur negatif olamaz.").max(100_000, "Kur çok büyük.").optional(),
});

const checkEditSchema = checkSchema.pick({
  description: true,
  dueDate: true,
  amount: true,
  serialNo: true,
  party: true,
  exchangeRate: true,
});

function checkInput(formData: FormData) {
  const al = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" && v.trim() ? v : undefined;
  };
  return {
    method: al("method") ?? "CEK",
    direction: al("direction") ?? "GELIR",
    description: al("description"),
    dueDate: al("dueDate"),
    amount: al("amount") ?? "0",
    serialNo: al("serialNo"),
    party: al("party"),
    currency: al("currency") ?? "TRY",
    exchangeRate: al("exchangeRate"),
  };
}

function partiyiAyir(partyStr: string | undefined) {
  let customerId: string | null = null;
  let supplierId: string | null = null;
  if (partyStr) {
    const [ptype, pid] = partyStr.split("_");
    if (ptype === "MÜŞTERİ") customerId = pid ?? null;
    else if (ptype === "TEDARİKÇİ") supplierId = pid ?? null;
  }
  return { customerId, supplierId };
}

export async function createCheckMovement(formData: FormData) {
  const { scope } = await requireRole([...FINANCE_ROLES]);

  const parsed = checkSchema.safeParse(checkInput(formData));
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };

  const { method, direction, amount: amountVal, currency, exchangeRate } = parsed.data;
  const bankAndIssuer = parsed.data.description ?? "";
  const status = baslangicDurumu(direction);
  const serialNo = parsed.data.serialNo ?? null;
  const { customerId, supplierId } = partiyiAyir(parsed.data.party);

  const dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate) : new Date();

  await prisma.financialMovement.create({
    data: {
      direction,
      method,
      category: status,
      description: bankAndIssuer,
      serialNo,
      amount: amountVal,
      date: new Date(),
      dueDate: dueDate,
      settled: false,

      currency,
      exchangeRate: currency !== "TRY" && exchangeRate && exchangeRate > 0 ? rateDec(exchangeRate) : null,
      isDemo: scope.isDemo,
      customerId,
      supplierId,
    },
  });

  revalidatePath("/modul/cek-senet");
  revalidatePath("/modul/finans");
  if (customerId) revalidatePath(`/modul/crm/${customerId}`);
  if (supplierId) revalidatePath(`/modul/crm/${supplierId}`);
  
  return { ok: true };
}

export async function deleteCheckMovement(id: string, formData?: FormData) {
  try {
    const { session } = await requireRole([...FINANCE_ROLES]);
    if (session.role !== "ADMIN") {
      return { ok: false, error: "Bu işlemi yalnızca ADMIN yetkili kullanıcılar gerçekleştirebilir." };
    }

    const bagli = await prisma.financialMovement.findFirst({
      where: { id, invoicePaymentId: { not: null } },
      select: { id: true },
    });
    if (bagli) {
      return { ok: false, error: "Bu evrak bir fatura ödemesi; faturanın Ödemeler bölümünden silin." };
    }
    const ciro = await prisma.financialMovement.findFirst({
      where: { deletedAt: null, OR: [{ ciroKaynakId: id }, { id, ciroKaynakId: { not: null } }] },
      select: { id: true },
    });
    if (ciro) {
      return { ok: false, error: "Bu evrak ciro edilmiş; önce Çek/Senet ekranında \"Portföyde\" durumuna alın." };
    }

    await prisma.$transaction(async (tx) => {
      const mv = await tx.financialMovement.update({ where: { id }, data: { deletedAt: new Date() } });
      await syncOdemeFisi(tx as never, mv, { silindi: true, olay: "Evrak silindi", createdById: session.id });
    });

    revalidatePath("/modul/cek-senet");
    revalidatePath("/modul/finans");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Silme işlemi gerçekleştirilemedi.",
    };
  }
}

export async function setCheckStatus(id: string, hedefDurum: string, formData?: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  const mv = await prisma.financialMovement.findFirst({
    where: { id, isDemo: scope.isDemo, deletedAt: null, method: { in: ["CEK", "SENET"] } },
  });
  if (!mv) return { ok: false as const, error: "Kayıt bulunamadı." };

  const izinli = sonrakiDurumlar(mv.direction, mv.category);
  if (!izinli.includes(hedefDurum)) {
    return {
      ok: false as const,
      error: `"${mv.category}" durumundan "${hedefDurum}" durumuna geçilemez.`,
    };
  }

  const nextStatus = hedefDurum;
  const isSettled = KAPANIS_DURUMLARI.includes(hedefDurum);

  if (mv.settled && !isSettled) {
    if (formData?.get("geriAlmaOnayi") !== "evet") {
      return {
        ok: false as const,
        error:
          `Bu ${mv.method === "SENET" ? "senet" : "çek"} tahsil/ödeme olarak işaretli. ` +
          `Geri almak kasa bakiyesinden ${moneyNum(mv.amount).toLocaleString("tr-TR")} ` +
          `${mv.currency} düşürür. İşlemi onaylayın.`,
      };
    }
  }

  const bounce = hedefDurum === "Karşılıksız" && mv.category !== "Karşılıksız";
  const unbounce = mv.category === "Karşılıksız" && hedefDurum !== "Karşılıksız";
  const linked = mv.invoicePaymentId && mv.invoiceId ? { paymentId: mv.invoicePaymentId, invoiceId: mv.invoiceId } : null;

  const ciroEdiliyor = hedefDurum === CIRO_EDILDI;
  const ciroSupplierId = String(formData?.get("ciroSupplierId") ?? "").trim();
  const ciroInvoiceId = String(formData?.get("ciroInvoiceId") ?? "").trim();
  const tedarikci = ciroEdiliyor && ciroSupplierId
    ? await prisma.supplier.findFirst({
        where: { id: ciroSupplierId, isDemo: scope.isDemo, deletedAt: null },
        select: { id: true },
      })
    : null;
  if (ciroEdiliyor && !tedarikci) {
    return { ok: false as const, error: "Çekin ciro edildiği tedarikçiyi seçin." };
  }

  let muhasebeUyarisi: string | undefined;
  const degisenFaturalar = new Set<string>(linked ? [linked.invoiceId] : []);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "FinancialMovement" WHERE id = ${id} FOR UPDATE`;
      const guncel = await tx.financialMovement.findUnique({
        where: { id },
        select: { category: true, settled: true },
      });
      if (!guncel || guncel.category !== mv.category || guncel.settled !== mv.settled) {
        throw new Error("Kayıt bu arada değişti; sayfayı yenileyin.");
      }

      await tx.financialMovement.update({
        where: { id },
        data: {
          category: nextStatus,
          settled: isSettled,
          settledDate: isSettled ? new Date() : null,
        },
      });

      if (linked && bounce) {
        await tx.invoicePayment.updateMany({
          where: { id: linked.paymentId, deletedAt: null },
          data: { deletedAt: new Date() },
        });
        await recalcInvoicePaymentStatus(tx, linked.invoiceId);
      } else if (linked && unbounce) {
        await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${linked.invoiceId} FOR UPDATE`;
        const inv = await tx.invoice.findUnique({
          where: { id: linked.invoiceId },
          select: { totalAmount: true, invoiceNo: true },
        });
        const active = await tx.invoicePayment.findMany({
          where: { invoiceId: linked.invoiceId, deletedAt: null },
          select: { amount: true },
        });
        const paid = active.reduce((s, p) => s + moneyNum(p.amount), 0);
        const remaining = moneyNum(inv?.totalAmount ?? 0) - paid;
        if (moneyNum(mv.amount) > remaining + 0.005) {
          throw new Error(
            `${inv?.invoiceNo ?? "Fatura"} bu arada başka ödemeyle kapanmış (kalan ${remaining.toLocaleString("tr-TR")} ${mv.currency}); ` +
              `çek faturaya yeniden bağlanamaz. Çeki faturasız tahsilat olarak girin.`,
          );
        }
        await tx.invoicePayment.updateMany({
          where: { id: linked.paymentId, deletedAt: { not: null } },
          data: { deletedAt: null },
        });
        await recalcInvoicePaymentStatus(tx, linked.invoiceId);
      }

      if (mv.category === CIRO_EDILDI) {
        const karsi = await tx.financialMovement.findMany({ where: { ciroKaynakId: id, deletedAt: null } });
        for (const k of karsi) {
          await tx.financialMovement.update({ where: { id: k.id }, data: { deletedAt: new Date() } });
          if (k.invoicePaymentId && k.invoiceId) {
            await tx.invoicePayment.updateMany({
              where: { id: k.invoicePaymentId, deletedAt: null },
              data: { deletedAt: new Date() },
            });
            await recalcInvoicePaymentStatus(tx, k.invoiceId);
            degisenFaturalar.add(k.invoiceId);
          }
          await syncOdemeFisi(tx as never, k, { silindi: true, olay: `Ciro kalktı: ${nextStatus}`, createdById: session.id });
        }
      }

      const fisVar = linked
        ? true
        : (await tx.fisBaslik.count({ where: { financialMovementId: id, deletedAt: null } })) > 0;
      if (fisVar) {
        const fis = await syncOdemeFisi(
          tx as never,
          { ...mv, category: nextStatus, settled: isSettled },
          {
            silindi: false,
            olay: `${mv.method === "SENET" ? "Senet" : "Çek"}: ${nextStatus}`,
            createdById: session.id,
          },
        );
        if (!fis.ok) muhasebeUyarisi = fis.reason;
      }

      if (ciroEdiliyor && tedarikci) {
        const tutar = moneyNum(mv.amount);
        const method = mv.method === "SENET" ? CIRO_METHODS.SENET : CIRO_METHODS.CEK;
        const evrak = `${mv.method === "SENET" ? "Senet" : "Çek"}${mv.serialNo ? ` ${mv.serialNo}` : ""}`;
        let paymentId: string | null = null;
        let invoiceNo: string | null = null;
        if (ciroInvoiceId) {
          await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${ciroInvoiceId} FOR UPDATE`;
          const fatura = await tx.invoice.findFirst({
            where: { id: ciroInvoiceId, supplierId: tedarikci.id, type: { in: TEDARIKCI_BORC_TIPLERI }, status: "KESILDI", isDemo: scope.isDemo, deletedAt: null },
            include: { payments: { where: { deletedAt: null }, select: { amount: true } } },
          });
          if (!fatura) throw new Error("Seçilen alış faturası bulunamadı ya da kesilmemiş.");
          if (fatura.currency !== mv.currency) {
            throw new Error(`Fatura ${fatura.currency}, çek ${mv.currency}; para birimi aynı olmalı.`);
          }
          const kalan = moneyNum(fatura.totalAmount) - fatura.payments.reduce((s, p) => s + moneyNum(p.amount), 0);
          if (tutar > kalan + 0.005) {
            throw new Error(
              `Çek (${fmtMoney(tutar, mv.currency)}) faturanın kalanından (${fmtMoney(kalan, mv.currency)}) büyük. "Cari hesaba" seçin.`,
            );
          }
          const odeme = await tx.invoicePayment.create({
            data: { invoiceId: fatura.id, amount: mv.amount, method, note: `${evrak} cirosu`, date: new Date() },
          });
          paymentId = odeme.id;
          invoiceNo = fatura.invoiceNo;
          degisenFaturalar.add(fatura.id);
        }
        const karsi = await tx.financialMovement.create({
          data: {
            direction: "GIDER",
            method,
            category: paymentId ? INVOICE_PAYMENT_CATEGORY : "Ciro",
            amount: mv.amount,
            currency: mv.currency,
            exchangeRate: mv.exchangeRate,
            description: invoiceNo ? `Fatura Ödemesi: ${invoiceNo} (${evrak} cirosu)` : `${evrak} cirosu`,
            serialNo: mv.serialNo,
            date: new Date(),
            settled: true,
            settledDate: new Date(),
            supplierId: tedarikci.id,
            invoiceId: paymentId ? ciroInvoiceId : null,
            invoicePaymentId: paymentId,
            ciroKaynakId: mv.id,
            isDemo: mv.isDemo,
            createdById: session.id,
          },
        });
        if (paymentId) await recalcInvoicePaymentStatus(tx, ciroInvoiceId);
        const fis = await syncOdemeFisi(tx as never, karsi, { silindi: false, olay: "Ciro", createdById: session.id });
        if (!fis.ok) muhasebeUyarisi = fis.reason;
      }
    });
  } catch (err: unknown) {
    return { ok: false as const, error: err instanceof Error ? err.message : "İşlem yapılamadı." };
  }

  for (const f of degisenFaturalar) revalidatePath(`/modul/fatura/${f}`);
  if (degisenFaturalar.size > 0) revalidatePath("/modul/fatura");
  revalidatePath("/modul/muhasebe");
  revalidatePath("/modul/crm");

  const actor = getAuditActor();
  if (actor && mv.settled !== isSettled) {
    try {
      await prisma.auditLog.create({
        data: {
          userId: actor.id,
          userName: actor.name ?? null,
          userRole: actor.role,
          action: isSettled ? "CEK_TAHSIL" : "CEK_TAHSIL_GERI_ALINDI",
          resource: "FinancialMovement",
          resourceId: id,
          details: {
            oncekiDurum: mv.category,
            yeniDurum: nextStatus,
            tutar: moneyNum(mv.amount),
            paraBirimi: mv.currency,
          },
          isDemo: actor.isDemo,
        },
      });
    } catch (err) {
      console.warn("[audit] çek durum değişimi kaydedilemedi:", err);
    }
  }

  revalidatePath("/modul/cek-senet");
  revalidatePath("/modul/finans");
  return { ok: true as const, muhasebeUyarisi };
}

export async function editCheckMovement(id: string, formData: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  const girdi = checkInput(formData);
  const parsed = checkEditSchema.safeParse(girdi);
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };

  const bankAndIssuer = parsed.data.description ?? "";
  const serialNo = parsed.data.serialNo ?? null;
  const amountVal = parsed.data.amount;
  const { customerId, supplierId } = partiyiAyir(parsed.data.party);

  const dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate) : new Date();

  const mevcut = await prisma.financialMovement.findFirst({
    where: { id, isDemo: scope.isDemo },
    select: {
      invoicePaymentId: true,
      amount: true,
      customerId: true,
      supplierId: true,
      category: true,
      currency: true,
      exchangeRate: true,
    },
  });
  if (!mevcut) return { ok: false, error: "Kayıt bulunamadı." };
  const yeniKur =
    mevcut.currency !== "TRY" && parsed.data.exchangeRate && parsed.data.exchangeRate > 0
      ? parsed.data.exchangeRate
      : null;
  const kurDegisti = yeniKur !== null && Math.abs(moneyNum(mevcut.exchangeRate) - yeniKur) > 0.00005;
  const paraDegisti =
    Math.abs(moneyNum(mevcut.amount) - amountVal) > 0.005 ||
    mevcut.customerId !== customerId ||
    mevcut.supplierId !== supplierId ||
    kurDegisti;
  if (mevcut.invoicePaymentId && paraDegisti) {
    return {
      ok: false,
      error: "Bu evrak bir fatura ödemesi; tutarı ve carisi buradan değişmez. Faturadaki ödemeyi silip yeniden girin.",
    };
  }
  if (mevcut.category === CIRO_EDILDI && paraDegisti) {
    return { ok: false, error: "Ciro edilmiş evrakın tutarı ve carisi değişmez; önce \"Portföyde\" durumuna alın." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const mv = await tx.financialMovement.update({
        where: { id, isDemo: scope.isDemo },
        data: {
          description: bankAndIssuer,
          serialNo,
          amount: amountVal,
          dueDate: dueDate,
          customerId,
          supplierId,
          ...(kurDegisti && yeniKur !== null ? { exchangeRate: rateDec(yeniKur) } : {}),
        },
      });
      const fisVar = await tx.fisBaslik.count({ where: { financialMovementId: id, deletedAt: null } });
      if (paraDegisti && fisVar > 0) {
        await syncOdemeFisi(tx as never, mv, { silindi: false, olay: "Evrak düzeltildi", createdById: session.id });
      }
    });
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "Kaydedilemedi." };
  }

  revalidatePath("/modul/cek-senet");
  revalidatePath("/modul/finans");
  if (customerId) revalidatePath(`/modul/crm/${customerId}`);
  if (supplierId) revalidatePath(`/modul/crm/${supplierId}`);
  
  return { ok: true };
}
