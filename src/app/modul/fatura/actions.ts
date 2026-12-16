"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { fmtMoney, moneyDec, rateDec } from "@/lib/money";
import { CURRENCY_CODES } from "@/lib/constants";
import { odemeYonu } from "@/lib/fatura-yonu";
import { CIRO_EDILDI } from "@/lib/cari-etki";
import { baslangicDurumu } from "@/lib/cek-durum";
import { syncOrdersFinancialAfterInvoicing } from "@/lib/delivery-invoice";
import { recalcInvoicePaymentStatus, INVOICE_PAYMENT_CATEGORY } from "@/lib/invoice-payment";
import { reqStr, optStr, dateOpt, formatZodError } from "@/lib/validation";
import {
  expensesToInvoiceLines,
  readExpenseAmounts,
  sumExpenses,
} from "@/lib/export-expenses";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { createFaturaFisi, createFis } from "@/lib/muhasebe-fis";
import { syncOdemeFisi } from "@/lib/odeme-fis";
import { softDeleteData } from "@/lib/soft-delete";

const kurAlani = z.coerce.number().min(0, "Kur negatif olamaz.").max(100_000, "Kur çok büyük.").optional();
const kurDegeri = (currency: string, kur: number | undefined) =>
  currency !== "TRY" && kur && kur > 0 ? rateDec(kur) : null;

const createInvoiceSchema = z.object({
  invoiceNo: reqStr("Fatura no zorunludur.", 1, FIELD_LIMITS.CODE),
  type: reqStr("Fatura tipi zorunludur.", 1, FIELD_LIMITS.SHORT),
  partyId: reqStr("Cari seçilmelidir.", 1, FIELD_LIMITS.SHORT),
  currency: z.enum(CURRENCY_CODES, { error: "Geçersiz para birimi." }).default("TRY"),
  exchangeRate: kurAlani,
  taxRate: z.coerce.number().min(0, "KDV oranı negatif olamaz.").max(100, "KDV oranı en fazla %100.").default(20),
  issueDate: reqStr("Düzenleme tarihi zorunludur.", 1, 20),
  dueDate: reqStr("Vade tarihi zorunludur.", 1, 20),
  notes: optStr(FIELD_LIMITS.NOTES),
});

const invoiceItemSchema = z.object({
  invoiceId: reqStr("Fatura kimliği gerekli.", 1, FIELD_LIMITS.SHORT),
  description: reqStr("Açıklama zorunludur.", 1, FIELD_LIMITS.DESCRIPTION),
  quantity: z.coerce.number().positive("Adet 0'dan büyük olmalı.").max(FIELD_LIMITS.QTY),
  unitPrice: z.coerce.number().min(0, "Birim fiyat negatif olamaz.").max(FIELD_LIMITS.MONEY),
  unit: optStr(20),
  expenseType: z.enum(["KARGO", "SIGORTA", "GUMRUK"]).optional(),
});

const invoicePaymentSchema = z.object({
  invoiceId: reqStr("Fatura kimliği gerekli.", 1, FIELD_LIMITS.SHORT),
  amount: z.coerce.number().positive("Tutar 0'dan büyük olmalı.").max(FIELD_LIMITS.MONEY),
  method: z.enum(["NAKIT", "BANKA", "KART", "CEK", "SENET"], { error: "Geçersiz ödeme yöntemi." }),
  note: optStr(FIELD_LIMITS.NOTES),
  bankAccountId: optStr(FIELD_LIMITS.SHORT),
  serialNo: optStr(FIELD_LIMITS.CODE),
  dueDate: dateOpt(),
  exchangeRate: kurAlani,
});

const createInvoiceFromDeliveryNotesSchema = z.object({
  exchangeRate: kurAlani,
  invoiceNo: reqStr("Fatura no zorunludur.", 1, FIELD_LIMITS.CODE),
  dueDate: reqStr("Vade tarihi zorunludur.", 1, 20),
  issueDate: optStr(20),
  notes: optStr(FIELD_LIMITS.NOTES),
});

const NOT_EDITABLE =
  "Kalemler yalnız taslak faturada değişir. Kesilmiş fatura için iptal edip yenisini kesin ya da iade/fark faturası düzenleyin.";

async function recalcInvoiceTotals(
  tx: Pick<typeof prisma, "invoiceItem" | "invoice">,
  invoiceId: string,
  taxRate: number,
) {
  const items = await tx.invoiceItem.findMany({ where: { invoiceId, deletedAt: null } });
  const subtotal = items.reduce((acc, it) => acc + Number(it.amount), 0);
  const taxAmount = (subtotal * taxRate) / 100;
  const totalAmount = subtotal + taxAmount;
  await tx.invoice.update({
    where: { id: invoiceId },
    data: { subtotal, taxAmount, totalAmount },
  });
}

export async function linkInvoiceToOrder(invoiceId: string, orderId: string | null) {
  const { scope } = await requireRole([...FINANCE_ROLES]);

  const inv = await prisma.invoice.findFirst({
    where: { id: invoiceId, isDemo: scope.isDemo, deletedAt: null },
    select: { id: true },
  });
  if (!inv) return { ok: false, error: "Fatura bulunamadı." };

  if (orderId) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, isDemo: scope.isDemo, deletedAt: null },
      select: { id: true },
    });
    if (!order) return { ok: false, error: "Sipariş bulunamadı." };
  }

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { orderId },
  });

  await prisma.financialMovement.updateMany({
    where: { invoiceId, isDemo: scope.isDemo, settled: false },
    data: { orderId },
  });

  revalidatePath(`/modul/fatura/${invoiceId}`);
  revalidatePath("/modul/fatura");
  return { ok: true };
}

const DOCUMENT_STATUSES = ["TASLAK", "KESILDI", "IPTAL"] as const;

export async function updateInvoiceStatus(id: string, status: string) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);
  if (!DOCUMENT_STATUSES.includes(status as (typeof DOCUMENT_STATUSES)[number])) {
    return {
      ok: false,
      error: "Geçersiz belge durumu. Ödeme durumu tahsilat kayıtlarından otomatik belirlenir.",
    };
  }
  try {
    const inv = await prisma.invoice.findFirst({
      where: { id, isDemo: scope.isDemo, deletedAt: null },
      select: {
        status: true,
        totalAmount: true,
        _count: {
          select: {
            items: { where: { deletedAt: null } },
            payments: { where: { deletedAt: null } },
          },
        },
      },
    });
    if (!inv) return { ok: false, error: "Fatura bulunamadı." };
    if (inv.status === status) return { ok: true };
    if (inv.status === "IPTAL") {
      return { ok: false, error: "İptal edilmiş fatura yeniden açılamaz; yeni fatura kesin." };
    }
    if (inv.status === "KESILDI" && status === "TASLAK") {
      return {
        ok: false,
        error:
          "Kesilmiş fatura taslağa dönemez. Düzeltme için faturayı iptal edip yenisini kesin ya da iade/fark faturası düzenleyin.",
      };
    }
    if (status === "KESILDI" && (inv._count.items === 0 || !(Number(inv.totalAmount) > 0))) {
      return { ok: false, error: "Kalemsiz ya da sıfır tutarlı fatura kesilemez." };
    }
    if (status === "IPTAL" && inv._count.payments > 0) {
      return {
        ok: false,
        error: `Bu faturada ${inv._count.payments} ödeme kaydı var. İptalden önce ödemeleri silin (kasa/banka hareketi de geri alınır).`,
      };
    }

    if (status === "IPTAL") {
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${id} FOR UPDATE`;
        const activePayments = await tx.invoicePayment.count({ where: { invoiceId: id, deletedAt: null } });
        if (activePayments > 0) throw new Error("Faturaya bu arada ödeme girildi; iptal edilmedi.");
        const done = await tx.invoice.updateMany({
          where: { id, status: inv.status, deletedAt: null },
          data: { status: "IPTAL" },
        });
        if (done.count === 0) throw new Error("Fatura durumu bu arada değişti; sayfayı yenileyin.");

        const fis = await tx.fisBaslik.findFirst({
          where: { invoiceId: id, deletedAt: null },
          include: { detaylar: true },
        });
        if (fis) {
          await createFis(tx as never, {
            tarih: new Date(),
            fisTipi: fis.fisTipi,
            kaynakModul: fis.kaynakModul,
            aciklama: `İptal: ${fis.aciklama ?? fis.fisNo} (${fis.fisNo} ters kaydı)`,
            customerId: fis.customerId,
            supplierId: fis.supplierId,
            isDemo: fis.isDemo,
            createdById: session?.id ?? null,
            satirlar: fis.detaylar.map((d) => ({
              hesapKodu: d.hesapKodu,
              borc: Number(d.alacak),
              alacak: Number(d.borc),
              aciklama: d.aciklama,
            })),
          });
        }

        await tx.financialMovement.updateMany({
          where: { invoiceId: id, invoicePaymentId: null, settled: false, deletedAt: null },
          data: softDeleteData(),
        });

        const notes = await tx.deliveryNote.findMany({
          where: { invoiceId: id },
          select: { orderId: true },
        });
        if (notes.length > 0) {
          await tx.deliveryNote.updateMany({ where: { invoiceId: id }, data: { invoiceId: null } });
          for (const orderId of [...new Set(notes.map((n) => n.orderId))]) {
            await tx.order.updateMany({
              where: { id: orderId, financialStatus: { in: ["FATURALANDI", "ODENDI"] } },
              data: { financialStatus: "BEKLIYOR" },
            });
          }
        }
      });

      revalidatePath("/modul/fatura");
      revalidatePath(`/modul/fatura/${id}`);
      revalidatePath("/modul/muhasebe");
      revalidatePath("/modul/teslimat");
      revalidatePath("/modul/siparis");
      return { ok: true };
    }

    await prisma.invoice.update({
      where: { id, isDemo: scope.isDemo },
      data: { status },
    });

    let muhasebeUyarisi: string | undefined;
    if (status === "KESILDI") {
      const sonuc = await muhasebelestirFatura(id);
      if (!sonuc.ok) muhasebeUyarisi = sonuc.error;
    }

    revalidatePath("/modul/fatura");
    revalidatePath(`/modul/fatura/${id}`);
    revalidatePath("/modul/muhasebe");
    return { ok: true, muhasebeUyarisi };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function muhasebelestirFatura(invoiceId: string) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  const fatura = await prisma.invoice.findFirst({
    where: { id: invoiceId, isDemo: scope.isDemo, deletedAt: null },
    select: {
      id: true,
      invoiceNo: true,
      type: true,
      issueDate: true,
      customerId: true,
      supplierId: true,
      totalAmount: true,
      taxAmount: true,
      tevkifatAmount: true,
      isDemo: true,
      status: true,
      currency: true,
      exchangeRate: true,
      muhasebeFisi: { select: { fisNo: true } },
      order: { select: { orderNo: true } },
    },
  });

  if (!fatura) return { ok: false as const, error: "Fatura bulunamadı." };
  if (fatura.status !== "KESILDI") {
    return { ok: false as const, error: "Yalnızca kesilmiş faturalar muhasebeleştirilir." };
  }
  if (fatura.muhasebeFisi) {
    return { ok: true as const, fisNo: fatura.muhasebeFisi.fisNo, zatenVardi: true };
  }

  const sonuc = await createFaturaFisi(
    prisma as never,
    { ...fatura, orderNo: fatura.order?.orderNo ?? null },
    session?.id ?? null,
  );

  if (!sonuc.ok) return { ok: false as const, error: sonuc.reason };

  revalidatePath("/modul/muhasebe");
  revalidatePath("/modul/muhasebe/mizan");
  revalidatePath(`/modul/fatura/${invoiceId}`);
  return { ok: true as const, fisNo: sonuc.fisNo };
}

export async function muhasebelestirOdeme(movementId: string) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);
  try {
    const sonuc = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "FinancialMovement" WHERE id = ${movementId} FOR UPDATE`;
      const mv = await tx.financialMovement.findFirst({
        where: {
          id: movementId,
          isDemo: scope.isDemo,
          deletedAt: null,
          OR: [{ invoicePaymentId: { not: null } }, { ciroKaynakId: { not: null } }],
        },
      });
      if (!mv) throw new Error("Ödeme hareketi bulunamadı.");
      return syncOdemeFisi(tx as never, mv, {
        silindi: false,
        olay: mv.direction === "GELIR" ? "Tahsilat" : "Ödeme",
        createdById: session.id,
      });
    });
    if (!sonuc.ok) return { ok: false as const, error: sonuc.reason };
    revalidatePath("/modul/muhasebe");
    revalidatePath("/modul/muhasebe/mizan");
    return { ok: true as const, fisNo: sonuc.fisNo };
  } catch (err: unknown) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Muhasebeleştirilemedi." };
  }
}

export async function setInvoiceExchangeRate(invoiceId: string, rate: number) {
  const { scope } = await requireRole([...FINANCE_ROLES]);
  const kur = kurAlani.safeParse(rate);
  if (!kur.success || !kur.data || !(kur.data > 0)) {
    return { ok: false as const, error: "Geçerli bir kur girin (1 birim döviz kaç TL)." };
  }
  const inv = await prisma.invoice.findFirst({
    where: { id: invoiceId, isDemo: scope.isDemo, deletedAt: null },
    select: { currency: true, status: true, muhasebeFisi: { select: { fisNo: true } } },
  });
  if (!inv) return { ok: false as const, error: "Fatura bulunamadı." };
  if (inv.currency === "TRY") return { ok: false as const, error: "TL faturada kur olmaz." };
  if (inv.status === "IPTAL") return { ok: false as const, error: "İptal edilmiş faturanın kuru değişmez." };
  if (inv.muhasebeFisi) {
    return { ok: false as const, error: `Muhasebe fişi (${inv.muhasebeFisi.fisNo}) bu kurla kesilmiş; kur değişmez.` };
  }
  await prisma.invoice.update({ where: { id: invoiceId }, data: { exchangeRate: rateDec(kur.data) } });

  let muhasebeUyarisi: string | undefined;
  if (inv.status === "KESILDI") {
    const fis = await muhasebelestirFatura(invoiceId);
    if (!fis.ok) muhasebeUyarisi = fis.error;
  }
  revalidatePath(`/modul/fatura/${invoiceId}`);
  revalidatePath("/modul/muhasebe");
  return { ok: true as const, muhasebeUyarisi };
}

export async function softDeleteInvoice(id: string) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);
  if (session.role !== "ADMIN") return { ok: false, error: "Sadece ADMIN silebilir." };
  try {
    const inv = await prisma.invoice.findFirst({
      where: { id, isDemo: scope.isDemo, deletedAt: null },
      select: { status: true },
    });
    if (!inv) return { ok: false, error: "Fatura bulunamadı." };
    if (inv.status === "KESILDI") {
      return { ok: false, error: "Kesilmiş fatura silinemez; önce durumunu İptal yapın." };
    }
    const odeme = await prisma.invoicePayment.count({ where: { invoiceId: id, deletedAt: null } });
    if (odeme > 0) {
      return { ok: false, error: "Ödeme kaydı olan fatura silinemez; önce ödemeleri silin." };
    }
    await prisma.invoice.update({
      where: { id, isDemo: scope.isDemo },
      data: {
        status: "IPTAL",
        deletedAt: new Date(),
      },
    });
    revalidatePath("/modul/fatura");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function createInvoice(formData: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  const parsed = createInvoiceSchema.safeParse({
    invoiceNo: formData.get("invoiceNo") ?? undefined,
    type: formData.get("type") ?? undefined,
    partyId: formData.get("partyId") ?? undefined,
    issueDate: formData.get("issueDate") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
    notes: formData.get("notes") ?? undefined,
    currency: formData.get("currency") || undefined,
    taxRate: formData.get("taxRate") || undefined,
    exchangeRate: formData.get("exchangeRate") || undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { currency, exchangeRate, taxRate, invoiceNo, type, partyId, issueDate: issueDateStr, dueDate: dueDateStr, notes } = parsed.data;

  const issueDate = new Date(issueDateStr);
  const dueDate = new Date(dueDateStr);

  try {
    const existing = await prisma.invoice.findUnique({ where: { invoiceNo } });
    if (existing) {
      return { ok: false, error: "Bu fatura numarası zaten kullanımda." };
    }

     
    const data: any = {
      invoiceNo,
      type,
      issueDate,
      dueDate,
      notes: notes ?? null,
      currency,
      exchangeRate: kurDegeri(currency, exchangeRate),
      taxRate,
      isDemo: scope.isDemo,
      status: "TASLAK",
    };

    if (type === "SATIS") {
      data.customerId = partyId;
    } else {
      data.supplierId = partyId;
    }

    const created = await prisma.invoice.create({ data });

    revalidatePath("/modul/fatura");
    return { ok: true, id: created.id };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function addInvoiceItem(formData: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  const parsed = invoiceItemSchema.safeParse({
    invoiceId: formData.get("invoiceId") ?? undefined,
    description: formData.get("description") ?? undefined,
    quantity: formData.get("quantity") ?? "0",
    unitPrice: formData.get("unitPrice") ?? "0",
    unit: (formData.get("unit") ?? undefined) || "adet",
    expenseType: (formData.get("expenseType")?.toString() || undefined) as
      | "KARGO"
      | "SIGORTA"
      | "GUMRUK"
      | undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { invoiceId, description, quantity, unitPrice, unit, expenseType } = parsed.data;

  const amount = quantity * unitPrice;

  try {
    const inv = await prisma.invoice.findUnique({ where: { id: invoiceId, isDemo: scope.isDemo } });
    if (!inv) return { ok: false, error: "Fatura bulunamadı." };
    if (inv.status !== "TASLAK") return { ok: false, error: NOT_EDITABLE };

    await prisma.$transaction(async (tx) => {
      const locked = await tx.invoice.updateMany({
        where: { id: invoiceId, status: "TASLAK", deletedAt: null },
        data: { updatedAt: new Date() },
      });
      if (locked.count === 0) throw new Error(NOT_EDITABLE);

      await tx.invoiceItem.create({
        data: { invoiceId, description, quantity, unit, unitPrice, amount, expenseType: expenseType ?? null },
      });
      await recalcInvoiceTotals(tx, invoiceId, Number(inv.taxRate));
    });

    revalidatePath(`/modul/fatura/${invoiceId}`);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function removeInvoiceItem(itemId: string, invoiceId: string) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);
  try {
    const inv = await prisma.invoice.findUnique({ where: { id: invoiceId, isDemo: scope.isDemo } });
    if (!inv) return { ok: false, error: "Fatura bulunamadı." };
    if (inv.status !== "TASLAK") return { ok: false, error: NOT_EDITABLE };

    await prisma.$transaction(async (tx) => {
      const locked = await tx.invoice.updateMany({
        where: { id: invoiceId, status: "TASLAK", deletedAt: null },
        data: { updatedAt: new Date() },
      });
      if (locked.count === 0) throw new Error(NOT_EDITABLE);

      const removed = await tx.invoiceItem.updateMany({
        where: { id: itemId, invoiceId, deletedAt: null },
        data: softDeleteData(),
      });
      if (removed.count === 0) throw new Error("Kalem bulunamadı.");
      await recalcInvoiceTotals(tx, invoiceId, Number(inv.taxRate));
    });

    revalidatePath(`/modul/fatura/${invoiceId}`);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function addInvoicePayment(formData: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  const parsed = invoicePaymentSchema.safeParse({
    invoiceId: formData.get("invoiceId") ?? undefined,
    amount: formData.get("amount") ?? "0",
    method: formData.get("method") ?? undefined,
    note: formData.get("note") ?? undefined,
    bankAccountId: formData.get("bankAccountId") ?? undefined,
    serialNo: formData.get("serialNo") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
    exchangeRate: formData.get("exchangeRate") || undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { exchangeRate, invoiceId, amount, method, note, bankAccountId, serialNo, dueDate: dueDateStr } = parsed.data;
  const dueDate = dueDateStr ? new Date(dueDateStr) : null;

  if ((method === "BANKA" || method === "KART") && !bankAccountId) {
    return { ok: false, error: "Banka / kart ödemelerinde hesap seçimi zorunludur." };
  }

  try {
    const inv = await prisma.invoice.findUnique({
      where: { id: invoiceId, isDemo: scope.isDemo },
    });
    if (!inv) return { ok: false, error: "Fatura bulunamadı." };

    if (bankAccountId) {
      const bank = await prisma.companyBankAccount.findFirst({
        where: { id: bankAccountId, isActive: true },
      });
      if (!bank) return { ok: false, error: "Geçersiz banka hesabı." };
    }

    if (inv.status === "IPTAL" || inv.deletedAt) {
      return { ok: false, error: "İptal edilmiş faturaya ödeme girilemez." };
    }

    let muhasebeUyarisi: string | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${invoiceId} FOR UPDATE`;
      const paidSoFar = await tx.invoicePayment.findMany({
        where: { invoiceId, deletedAt: null },
        select: { amount: true },
      });
      const paid = paidSoFar.reduce((sum, p) => sum + Number(p.amount), 0);
      const remaining = Math.round((Number(inv.totalAmount) - paid) * 100) / 100;
      if (amount > remaining + 0.005) {
        throw new Error(
          remaining > 0.005
            ? `Faturanın kalan tutarı ${fmtMoney(remaining, inv.currency)}; daha fazlası girilemez. Fazlası avanssa Finans'tan cariye faturasız hareket olarak girin.`
            : "Bu fatura tamamen ödenmiş; yeni ödeme girilemez. Avanssa Finans'tan cariye faturasız hareket olarak girin.",
        );
      }

      const payment = await tx.invoicePayment.create({
        data: {
          invoiceId,
          amount,
          method,
          note: note ?? null,
          bankAccountId: bankAccountId ?? null,
          date: new Date(),
        },
      });

      const direction = odemeYonu(inv);
      const descPrefix = direction === "GELIR" ? "Fatura Tahsilatı" : "Fatura Ödemesi";
      const isPortfolio = method === "CEK" || method === "SENET";

      const movement = await tx.financialMovement.create({
        data: {
          direction,
          method,
          category: isPortfolio ? baslangicDurumu(direction) : INVOICE_PAYMENT_CATEGORY,
          amount,
          currency: inv.currency,
          exchangeRate: kurDegeri(inv.currency, exchangeRate),
          description: `${descPrefix}: ${inv.invoiceNo}${serialNo ? ` (Seri: ${serialNo})` : ""}`,
          date: new Date(),
          serialNo,
          dueDate,
          customerId: inv.customerId,
          supplierId: inv.supplierId,
          orderId: inv.orderId,
          bankAccountId: bankAccountId ?? null,
          invoiceId,
          invoicePaymentId: payment.id,
          settled: !isPortfolio,
          settledDate: isPortfolio ? null : new Date(),
          isDemo: scope.isDemo,
          createdById: session.id,
        },
      });

      await recalcInvoicePaymentStatus(tx, invoiceId);

      const fis = await syncOdemeFisi(tx as never, movement, {
        silindi: false,
        olay: direction === "GELIR" ? "Tahsilat" : "Ödeme",
        createdById: session.id,
      });
      if (!fis.ok) muhasebeUyarisi = fis.reason;
    });

    revalidatePath(`/modul/fatura/${invoiceId}`);
    revalidatePath(`/modul/fatura`);
    revalidatePath(`/modul/finans`);
    revalidatePath("/modul/muhasebe");
    return { ok: true, muhasebeUyarisi };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function removeInvoicePayment(paymentId: string, invoiceId: string) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);
  try {
    const inv = await prisma.invoice.findUnique({
      where: { id: invoiceId, isDemo: scope.isDemo }
    });
    if (!inv) return { ok: false, error: "Fatura bulunamadı." };

    const payment = await prisma.invoicePayment.findFirst({
      where: { id: paymentId, invoiceId },
      include: { financialMovement: true },
    });
    if (!payment) return { ok: false, error: "Ödeme kaydı bulunamadı." };
    if (payment.financialMovement?.ciroKaynakId || payment.financialMovement?.category === CIRO_EDILDI) {
      return { ok: false, error: "Bu ödemenin çeki ciro edilmiş; önce Çek/Senet ekranında çeki \"Portföyde\" durumuna alın." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${invoiceId} FOR UPDATE`;

      const removed = await tx.invoicePayment.updateMany({
        where: { id: paymentId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (removed.count === 0) throw new Error("Ödeme bu arada silinmiş; sayfayı yenileyin.");

      if (payment.financialMovement) {
        await tx.financialMovement.update({ where: { id: payment.financialMovement.id }, data: { deletedAt: new Date() } });
      }

      await recalcInvoicePaymentStatus(tx, invoiceId);

      if (payment.financialMovement) {
        await syncOdemeFisi(tx as never, payment.financialMovement, {
          silindi: true,
          olay: "Ödeme silindi",
          createdById: session.id,
        });
      }
    });

    revalidatePath(`/modul/fatura/${invoiceId}`);
    revalidatePath(`/modul/fatura`);
    revalidatePath(`/modul/finans`);
    revalidatePath("/modul/muhasebe");
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function uploadInvoice(_formData: FormData) {
  const { session } = await requireRole([...FINANCE_ROLES]);
  return {
    ok: false,
    error:
      "Bu fatura oluşturma yöntemi devre dışı bırakıldı. Fatura kesmek için onaylı irsaliyelerden faturalandırma veya Finans > Yeni Fatura akışını kullanın.",
  };
}

export async function createInvoiceFromDeliveryNotes(formData: FormData) {
  const { session, scope } = await requireRole([...FINANCE_ROLES]);

  let noteIds: string[] = [];
  try {
    noteIds = JSON.parse(String(formData.get("deliveryNoteIds") ?? "[]"));
  } catch {
    return { ok: false, error: "Geçersiz irsaliye seçimi." };
  }
  if (noteIds.length === 0) {
    return { ok: false, error: "Fatura no, vade tarihi ve en az bir irsaliye seçilmelidir." };
  }

  const parsed = createInvoiceFromDeliveryNotesSchema.safeParse({
    invoiceNo: formData.get("invoiceNo") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
    issueDate: (formData.get("issueDate") ?? undefined) || new Date().toISOString().slice(0, 10),
    notes: formData.get("notes") ?? undefined,
    exchangeRate: formData.get("exchangeRate") || undefined,
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };
  const { invoiceNo, dueDate: dueDateStr, issueDate: issueDateStr, notes } = parsed.data;

  const existing = await prisma.invoice.findUnique({ where: { invoiceNo } });
  if (existing) return { ok: false, error: "Bu fatura numarası zaten kullanımda." };

  const deliveryNotes = await prisma.deliveryNote.findMany({
    where: {
      id: { in: noteIds },
      isDemo: scope.isDemo,
      deletedAt: null,
      status: "ONAYLANDI",
      invoiceId: null,
    },
    include: {
      items: { include: { orderItem: true } },
      order: {
        select: {
          id: true,
          orderNo: true,
          partyType: true,
          customerId: true,
          supplierId: true,
          currency: true,
          taxRate: true,
          quote: { select: { exchangeRate: true } },
        },
      },
    },
  });

  if (deliveryNotes.length !== noteIds.length) {
    return { ok: false, error: "Seçilen irsaliyelerden biri bulunamadı veya zaten faturalandı." };
  }

  const first = deliveryNotes[0].order;
  const partyKey =
    first.partyType === "MUSTERI"
      ? `c:${first.customerId}`
      : `s:${first.supplierId}`;
  if (deliveryNotes.some((dn) => {
    const k = dn.order.partyType === "MUSTERI" ? `c:${dn.order.customerId}` : `s:${dn.order.supplierId}`;
    return k !== partyKey;
  })) {
    return { ok: false, error: "Konsolide fatura için tüm irsaliyeler aynı cariye ait olmalıdır." };
  }

  const type = first.partyType === "MUSTERI" ? "SATIS" : "ALIS";
  const currency = first.currency || "TRY";
  const farkliPara = deliveryNotes.find((dn) => (dn.order.currency || "TRY") !== currency);
  if (farkliPara) {
    return {
      ok: false,
      error: `Seçilen irsaliyelerin para birimi farklı: ${first.orderNo} ${currency}, ${farkliPara.order.orderNo} ${farkliPara.order.currency || "TRY"}. Her para birimi için ayrı fatura kesin.`,
    };
  }
  const taxRate = Number(first.taxRate ?? 20);
  const farkliOran = deliveryNotes.find((dn) => Number(dn.order.taxRate ?? 20) !== taxRate);
  if (farkliOran) {
    return {
      ok: false,
      error:
        `Seçilen irsaliyelerin KDV oranları farklı (${farkliOran.deliveryNo} → %${farkliOran.order.taxRate}, ` +
        `diğerleri → %${taxRate}). Tek faturada tek oran olabilir; ayrı ayrı faturalayın.`,
    };
  }

  type AggLine = {
    orderItemId: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
  };
  const agg = new Map<string, AggLine>();

  for (const dn of deliveryNotes) {
    for (const line of dn.items) {
      const unitPrice = Number(line.orderItem.unitPrice);
      const key = line.orderItemId;
      const prev = agg.get(key);
      if (prev) {
        prev.quantity += line.quantityDelivered;
      } else {
        agg.set(key, {
          orderItemId: line.orderItemId,
          description: line.description,
          quantity: line.quantityDelivered,
          unit: line.unit,
          unitPrice,
        });
      }
    }
  }

  const lines = [...agg.values()];
  if (lines.length === 0) return { ok: false, error: "Faturalandırılacak kalem yok." };

  const expenseLineTotals = new Map<string, { label: string; amount: number }>();
  for (const dn of deliveryNotes) {
    const dnExpenses = readExpenseAmounts(dn);
    if (sumExpenses(dnExpenses) <= 0) continue;

    const dnRate = dn.order.quote?.exchangeRate ? Number(dn.order.quote.exchangeRate) : 0;
    if (currency !== "TRY" && !(dnRate > 0)) {
      return {
        ok: false,
        error:
          `${dn.deliveryNo} irsaliyesine TL masraf girilmiş ama ${currency} faturanın kuru ` +
          `bulunamadı. Masrafı çevirebilmek için bağlı teklifte döviz kuru olmalı.`,
      };
    }
    const fx = currency === "TRY" ? 1 : dnRate;

    for (const line of expensesToInvoiceLines(dnExpenses, fx)) {
      const prev = expenseLineTotals.get(line.expenseType);
      if (prev) prev.amount += line.amount;
      else expenseLineTotals.set(line.expenseType, { label: line.description, amount: line.amount });
    }
  }

  const expenseLines = [...expenseLineTotals.entries()].map(([expenseType, v]) => ({
    description: v.label,
    quantity: 1,
    unit: "kalem",
    unitPrice: Math.round(v.amount * 100) / 100,
    amount: Math.round(v.amount * 100) / 100,
    expenseType,
  }));

  const subtotal =
    lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0) +
    expenseLines.reduce((s, l) => s + l.amount, 0);
  const taxAmount = (subtotal * taxRate) / 100;
  const totalAmount = subtotal + taxAmount;

  try {
    const invoiceId = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          type,
          customerId: first.customerId,
          supplierId: first.supplierId,
          orderId: deliveryNotes.length === 1 ? first.id : null,
          issueDate: new Date(issueDateStr!),
          dueDate: new Date(dueDateStr),
          subtotal: moneyDec(subtotal),
          taxRate: moneyDec(taxRate),
          taxAmount: moneyDec(taxAmount),
          totalAmount: moneyDec(totalAmount),
          currency,
          exchangeRate: kurDegeri(currency, parsed.data.exchangeRate),
          status: "KESILDI",
          notes: notes
            ? `${notes} · İrsaliyeler: ${deliveryNotes.map((d) => d.deliveryNo).join(", ")}`
            : `İrsaliyeler: ${deliveryNotes.map((d) => d.deliveryNo).join(", ")}`,
          isDemo: scope.isDemo,
          items: {
            create: [
              ...lines.map((l) => ({
                description: l.description,
                quantity: l.quantity,
                unit: l.unit,
                unitPrice: moneyDec(l.unitPrice),
                amount: moneyDec(l.quantity * l.unitPrice),
                orderItemId: l.orderItemId as string | null,
                expenseType: null as string | null,
              })),
              ...expenseLines.map((l) => ({
                description: l.description,
                quantity: l.quantity,
                unit: l.unit,
                unitPrice: moneyDec(l.unitPrice),
                amount: moneyDec(l.amount),
                orderItemId: null as string | null,
                expenseType: l.expenseType as string | null,
              })),
            ],
          },
        },
      });

      await tx.deliveryNote.updateMany({
        where: { id: { in: noteIds } },
        data: { invoiceId: invoice.id },
      });

      await syncOrdersFinancialAfterInvoicing(
        tx,
        deliveryNotes.map((d) => d.orderId),
      );

      return invoice.id;
    });

    const fisSonucu = await muhasebelestirFatura(invoiceId);
    const muhasebeUyarisi = fisSonucu.ok ? undefined : fisSonucu.error;

    revalidatePath("/modul/fatura");
    revalidatePath("/modul/teslimat");
    revalidatePath("/modul/siparis");
    return { ok: true, id: invoiceId, muhasebeUyarisi };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "Fatura oluşturulamadı." };
  }
}
