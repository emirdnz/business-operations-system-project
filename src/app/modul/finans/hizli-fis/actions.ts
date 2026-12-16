"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CURRENCY_CODES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { FINANCE_ROLES, hasRole } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { nextExpenseNo } from "@/lib/sequences";
import { calcExpenseTax } from "@/lib/expense-tax";
import { dateReq } from "@/lib/validation";

async function requireWritableSession() {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Oturum bulunamadı.", session: null };
  if (!hasRole(session.role, FINANCE_ROLES)) {
    return { ok: false as const, error: "Salt okunur hesap: işlem yapılamaz.", session: null };
  }
  return { ok: true as const, error: null, session };
}

const CreateExpenseSchema = z.object({
  categoryId: z.string().min(1, "Kategori zorunludur"),
  vendorName: z.string().min(1, "Satıcı adı zorunludur").max(150, "Satıcı adı çok uzun"),
  vendorTaxNo: z.string().max(11, "VKN en fazla 11 hane olabilir").optional().nullable(),
  subTotal: z
    .string()
    .min(1, "Matrah zorunludur")
    .transform((v) => parseFloat(v.replace(",", ".")))
    .pipe(z.number({ error: "Geçersiz tutar" }).positive("Matrah sıfırdan büyük olmalıdır")),
  taxRate: z
    .string()
    .transform((v) => parseInt(v, 10))
    .pipe(z.number().min(0, "Geçersiz oran").max(100, "Geçersiz oran")),
  currency: z.enum(CURRENCY_CODES, { error: "Geçersiz para birimi" }).default("TRY"),
  paymentMethod: z.enum(["NAKIT", "KART", "BANKA"], { error: "Geçersiz ödeme yöntemi" }).default("NAKIT"),
  receiptType: z.enum(["FIS", "FATURA", "MAKBUZ", "YOK"], { error: "Geçersiz belge türü" }).default("FIS"),
  isOfficialDocument: z.boolean().default(false),
  date: dateReq("Tarih zorunludur"),
  description: z.string().min(1, "Açıklama zorunludur").max(300),
  paidByEmployeeId: z.string().optional().nullable(),
  isFromAdvance: z.boolean().default(false),
  reimbursementStatus: z.enum(["GEREKMEZ", "BEKLIYOR", "ODENDI"]).default("GEREKMEZ"),
});

const ApproveExpenseSchema = z.object({
  id: z.string().min(1),
  paymentMethod: z.enum(["NAKIT", "KART", "BANKA"]).optional(),
});

const RejectExpenseSchema = z.object({
  id: z.string().min(1),
  rejectionReason: z.string().min(1, "Red nedeni giriniz").max(300),
});

export async function createQuickExpense(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  const scope = demoFilter(session);

  const raw = {
    categoryId: formData.get("categoryId") || "",
    vendorName: formData.get("vendorName") || "",
    vendorTaxNo: formData.get("vendorTaxNo") || null,
    subTotal: formData.get("subTotal") || "",
    taxRate: formData.get("taxRate") ?? "20",
    currency: formData.get("currency") ?? "TRY",
    paymentMethod: formData.get("paymentMethod") ?? "NAKIT",
    receiptType: formData.get("receiptType") ?? "FIS",
    isOfficialDocument: formData.get("isOfficialDocument") === "on" || formData.get("isOfficialDocument") === "true",
    date: formData.get("date") || "",
    description: formData.get("description") || "",
    paidByEmployeeId: formData.get("paidByEmployeeId") || null,
    isFromAdvance: formData.get("isFromAdvance") === "on" || formData.get("isFromAdvance") === "true",
    reimbursementStatus: formData.get("reimbursementStatus") ?? "GEREKMEZ",
  };

  const parsed = CreateExpenseSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const errorMessages = Object.entries(fieldErrors)
      .map(([field, msgs]) => `${field}: ${msgs?.join(", ")}`)
      .join(" | ");
    return { ok: false, error: `Doğrulama hatası: ${errorMessages}` };
  }

  const data = parsed.data;

  const { taxAmount, totalAmount } = calcExpenseTax(
    data.subTotal,
    data.taxRate,
    data.isOfficialDocument ?? false,
  );

  const expenseNo = await nextExpenseNo();

  try {
    await prisma.quickExpense.create({
      data: {
        expenseNo,
        categoryId: data.categoryId,
        vendorName: data.vendorName,
        vendorTaxNo: data.vendorTaxNo ?? null,
        subTotal: data.subTotal,
        taxRate: data.taxRate,
        taxAmount,
        amount: totalAmount,
        currency: data.currency,
        paymentMethod: data.paymentMethod,
        receiptType: data.receiptType,
        isOfficialDocument: data.isOfficialDocument ?? false,
        date: new Date(data.date),
        description: data.description,
        paidByEmployeeId: data.paidByEmployeeId ?? null,
        isFromAdvance: data.isFromAdvance ?? false,
        reimbursementStatus: data.reimbursementStatus,
        status: "ONAY_BEKLIYOR",
        isDemo: scope.isDemo,
        createdById: session.id ?? null,
      },
    });

    revalidatePath("/modul/finans/hizli-fis");
    return { ok: true };
  } catch (err) {
    console.error("[createQuickExpense]", err);
    return { ok: false, error: "Kayıt sırasında bir hata oluştu." };
  }
}

export async function updateQuickExpense(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  const id = formData.get("id") as string;
  if (!id) return { ok: false, error: "ID zorunludur." };

  const raw = {
    categoryId: formData.get("categoryId") || "",
    vendorName: formData.get("vendorName") || "",
    vendorTaxNo: formData.get("vendorTaxNo") || null,
    subTotal: formData.get("subTotal") || "",
    taxRate: formData.get("taxRate") ?? "20",
    currency: formData.get("currency") ?? "TRY",
    paymentMethod: formData.get("paymentMethod") ?? "NAKIT",
    receiptType: formData.get("receiptType") ?? "FIS",
    isOfficialDocument: formData.get("isOfficialDocument") === "on" || formData.get("isOfficialDocument") === "true",
    date: formData.get("date") || "",
    description: formData.get("description") || "",
    paidByEmployeeId: formData.get("paidByEmployeeId") || null,
    isFromAdvance: formData.get("isFromAdvance") === "on" || formData.get("isFromAdvance") === "true",
    reimbursementStatus: formData.get("reimbursementStatus") ?? "GEREKMEZ",
  };

  const parsed = CreateExpenseSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const errorMessages = Object.entries(fieldErrors)
      .map(([field, msgs]) => `${field}: ${msgs?.join(", ")}`)
      .join(" | ");
    return { ok: false, error: `Doğrulama hatası: ${errorMessages}` };
  }

  const data = parsed.data;

  try {
    const expense = await prisma.quickExpense.findUnique({ where: { id } });
    if (!expense) return { ok: false, error: "Fiş bulunamadı." };
    if (expense.status === "ONAYLANDI") {
      return { ok: false, error: "Onaylanmış fiş doğrudan düzenlenemez. Önce onayı geri alınız." };
    }

    const { taxAmount, totalAmount } = calcExpenseTax(
      data.subTotal,
      data.taxRate,
      data.isOfficialDocument ?? false,
    );

    await prisma.quickExpense.update({
      where: { id },
      data: {
        categoryId: data.categoryId,
        vendorName: data.vendorName,
        vendorTaxNo: data.vendorTaxNo ?? null,
        subTotal: data.subTotal,
        taxRate: data.taxRate,
        taxAmount,
        amount: totalAmount,
        currency: data.currency,
        paymentMethod: data.paymentMethod,
        receiptType: data.receiptType,
        isOfficialDocument: data.isOfficialDocument ?? false,
        date: new Date(data.date),
        description: data.description,
        paidByEmployeeId: data.paidByEmployeeId ?? null,
        isFromAdvance: data.isFromAdvance ?? false,
        reimbursementStatus: data.reimbursementStatus,
      },
    });

    revalidatePath("/modul/finans/hizli-fis");
    return { ok: true };
  } catch (err) {
    console.error("[updateQuickExpense]", err);
    return { ok: false, error: "Güncelleme sırasında bir hata oluştu." };
  }
}

export async function approveExpense(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  if (!["ADMIN", "YONETIM", "MUHASEBE"].includes(session.role ?? "")) {
    return { ok: false, error: "Bu işlem için yetkiniz yok." };
  }

  const parsed = ApproveExpenseSchema.safeParse({
    id: formData.get("id") ?? undefined,
    paymentMethod: formData.get("paymentMethod") ?? undefined,
  });
  if (!parsed.success) return { ok: false, error: "Geçersiz veri." };

  const { id, paymentMethod } = parsed.data;

  try {
    const expense = await prisma.quickExpense.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!expense) return { ok: false, error: "Fiş bulunamadı." };
    if (expense.status === "ONAYLANDI") return { ok: false, error: "Bu fiş zaten onaylanmış." };
    if (expense.status === "REDDEDILDI") return { ok: false, error: "Reddedilmiş fiş onaylanamaz." };

    await prisma.$transaction(async (tx) => {
      let movementId: string | null = null;

      if (!expense.paidByEmployeeId) {
        const effectiveMethod = paymentMethod ?? (expense.paymentMethod as "NAKIT" | "KART" | "BANKA");

        const movement = await tx.financialMovement.create({
          data: {
            direction: "GIDER",
            method: effectiveMethod,
            category: expense.category.code,
            amount: expense.amount,
            currency: expense.currency,
            description: `[${expense.expenseNo}] ${expense.vendorName} — ${expense.description}`,
            date: expense.date,
            settled: true,
            isDemo: expense.isDemo,
          },
        });
        movementId = movement.id;
      }

      await tx.quickExpense.update({
        where: { id },
        data: {
          status: "ONAYLANDI",
          approvedBy: session.fullName ?? session.email,
          approvedAt: new Date(),
          financialMovementId: movementId,
          reimbursementStatus: expense.paidByEmployeeId ? "BEKLIYOR" : "GEREKMEZ",
        },
      });
    });

    revalidatePath("/modul/finans/hizli-fis");
    revalidatePath("/modul/finans");
    return { ok: true };
  } catch (err) {
    console.error("[approveExpense]", err);
    return { ok: false, error: "Onay işlemi sırasında bir hata oluştu." };
  }
}

export async function rejectExpense(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  if (!["ADMIN", "YONETIM", "MUHASEBE"].includes(session.role ?? "")) {
    return { ok: false, error: "Bu işlem için yetkiniz yok." };
  }

  const parsed = RejectExpenseSchema.safeParse({
    id: formData.get("id") ?? undefined,
    rejectionReason: formData.get("rejectionReason") ?? undefined,
  });
  if (!parsed.success) {
    const firstError = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
    return { ok: false, error: firstError ?? "Geçersiz veri." };
  }

  try {
    await prisma.quickExpense.update({
      where: { id: parsed.data.id },
      data: {
        status: "REDDEDILDI",
        rejectionReason: parsed.data.rejectionReason,
        approvedBy: session.fullName ?? session.email,
        approvedAt: new Date(),
      },
    });

    revalidatePath("/modul/finans/hizli-fis");
    return { ok: true };
  } catch (err) {
    console.error("[rejectExpense]", err);
    return { ok: false, error: "Red işlemi sırasında bir hata oluştu." };
  }
}

export async function deleteQuickExpense(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  if (!["ADMIN", "YONETIM", "MUHASEBE"].includes(session.role ?? "")) {
    throw new Error("Bu işlem için yetkiniz yok. Fiş silme yalnızca ADMIN, YONETIM veya MUHASEBE rollerine açıktır.");
  }

  const id = formData.get("id") as string;
  if (!id) return { ok: false, error: "ID zorunludur." };

  try {
    const expense = await prisma.quickExpense.findUnique({ where: { id } });
    if (!expense) return { ok: false, error: "Fiş bulunamadı." };

    if (expense.status === "ONAYLANDI") {
      throw new Error("Onaylanmış fiş silinemez. Kasa/defter manipülasyonu engellendi.");
    }

    await prisma.$transaction(async (tx) => {
      if (expense.financialMovementId) {
        await tx.financialMovement.update({ where: { id: expense.financialMovementId }, data: { deletedAt: new Date() } });
      }
      if (expense.reimbursementMovementId) {
        await tx.financialMovement.update({ where: { id: expense.reimbursementMovementId }, data: { deletedAt: new Date() } });
      }

      await tx.quickExpense.delete({ where: { id } });
    });

    revalidatePath("/modul/finans/hizli-fis");
    return { ok: true };
  } catch (err) {
    console.error("[deleteQuickExpense]", err);
    if (err instanceof Error && (err.message.includes("Onaylanmış") || err.message.includes("yetkiniz yok"))) {
      throw err;
    }
    return { ok: false, error: "Silme sırasında bir hata oluştu." };
  }
}

export async function revertExpense(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  if (!["ADMIN", "YONETIM", "MUHASEBE"].includes(session.role ?? "")) {
    return { ok: false, error: "Bu işlem için yetkiniz yok." };
  }

  const id = formData.get("id") as string;
  if (!id) return { ok: false, error: "ID zorunludur." };

  try {
    const expense = await prisma.quickExpense.findUnique({ where: { id } });
    if (!expense) return { ok: false, error: "Fiş bulunamadı." };

    await prisma.$transaction(async (tx) => {
      await tx.quickExpense.update({
        where: { id },
        data: {
          status: "ONAY_BEKLIYOR",
          approvedBy: null,
          approvedAt: null,
          reimbursementStatus: "GEREKMEZ",
          financialMovement: expense.financialMovementId ? { disconnect: true } : undefined,
          reimbursementMovement: expense.reimbursementMovementId ? { disconnect: true } : undefined,
        }
      });

      if (expense.financialMovementId) {
        await tx.financialMovement.update({ where: { id: expense.financialMovementId }, data: { deletedAt: new Date() } });
      }
      if (expense.reimbursementMovementId) {
        await tx.financialMovement.update({ where: { id: expense.reimbursementMovementId }, data: { deletedAt: new Date() } });
      }
    });

    revalidatePath("/modul/finans/hizli-fis");
    revalidatePath("/modul/finans");
    return { ok: true };
  } catch (err) {
    console.error("[revertExpense]", err);
    return { ok: false, error: "Geri alma sırasında bir hata oluştu." };
  }
}

const PayReimbursementSchema = z.object({
  id: z.string().min(1),
  paymentMethod: z.enum(["NAKIT", "KART", "BANKA"]).default("NAKIT"),
});

export async function payReimbursement(formData: FormData) {
  const gate = await requireWritableSession();
  if (!gate.ok || !gate.session) return { ok: false, error: gate.error };
  const session = gate.session;

  if (!["ADMIN", "YONETIM", "MUHASEBE"].includes(session.role ?? "")) {
    return { ok: false, error: "Bu işlem için yetkiniz yok." };
  }

  const parsed = PayReimbursementSchema.safeParse({
    id: formData.get("id") ?? undefined,
    paymentMethod: formData.get("paymentMethod") ?? "NAKIT",
  });
  if (!parsed.success) return { ok: false, error: "Geçersiz veri." };

  const { id, paymentMethod } = parsed.data;

  try {
    const expense = await prisma.quickExpense.findUnique({
      where: { id },
      include: { paidByEmployee: true },
    });

    if (!expense) return { ok: false, error: "Fiş bulunamadı." };
    if (expense.status !== "ONAYLANDI") return { ok: false, error: "Sadece onaylanmış fişlerin iadesi yapılabilir." };
    if (expense.reimbursementStatus !== "BEKLIYOR") return { ok: false, error: "Bu fiş için iade beklenmiyor veya zaten ödenmiş." };
    if (!expense.paidByEmployee) return { ok: false, error: "Ödeyen personel bilgisi bulunamadı." };

    await prisma.$transaction(async (tx) => {
      const movement = await tx.financialMovement.create({
        data: {
          direction: "GIDER",
          method: paymentMethod,
          category: "Personel Masraf İadesi",
          amount: expense.amount,
          currency: expense.currency,
          description: `[${expense.expenseNo}] ${expense.paidByEmployee?.fullName} — Masraf İadesi`,
          date: new Date(),
          settled: true,
          isDemo: expense.isDemo,
          createdById: session.id ?? null,
        },
      });

      await tx.quickExpense.update({
        where: { id },
        data: {
          reimbursementStatus: "ODENDI",
          reimbursementMovementId: movement.id,
        },
      });
    });

    revalidatePath("/modul/finans/hizli-fis");
    revalidatePath("/modul/finans");
    return { ok: true };
  } catch (err) {
    console.error("[payReimbursement]", err);
    return { ok: false, error: "Ödeme işlemi sırasında bir hata oluştu." };
  }
}
