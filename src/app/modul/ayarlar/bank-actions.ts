"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CURRENCY_CODES } from "@/lib/constants";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ADMIN_ROLES, hasRole } from "@/lib/roles";
import { bankNameUpper } from "@/lib/bank-text";

const bankAccountSchema = z.object({
  bankName: z.string().min(2, "Banka adı zorunludur.").max(FIELD_LIMITS.BANK_NAME, "Banka adı çok uzun.").trim().transform(bankNameUpper),
  branchName: z.string().max(FIELD_LIMITS.SHORT, "Şube adı çok uzun.").optional().transform((s) => bankNameUpper(s?.trim() || null)),
  accountName: z.string().max(FIELD_LIMITS.NAME, "Hesap adı çok uzun.").optional().transform((s) => s?.trim() || null),
  iban: z.preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const clean = v.replace(/\s+/g, "").toUpperCase();
      return /^\d/.test(clean) ? "TR" + clean : clean;
    },
    z
      .string()
      .min(15, "Geçerli bir IBAN girin.")
      .max(FIELD_LIMITS.IBAN, "IBAN çok uzun.")
      .refine((s) => /^TR\d{24}$/.test(s), "IBAN TR ve 24 rakamdan oluşmalı."),
  ),
  currency: z.enum(CURRENCY_CODES).default("TRY"),
  isDefault: z.boolean().default(false),
});

function normalizeIban(iban: string): string {
  return iban.replace(/\s+/g, "").toUpperCase();
}

async function requireAdminOrYonetim() {
  const session = await getSession();
  if (!hasRole(session?.role, ADMIN_ROLES)) {
    return { ok: false as const, error: "Yetkiniz bulunmuyor." };
  }
  return { ok: true as const, session: session! };
}

export async function saveCompanyBankAccount(formData: FormData) {
  const auth = await requireAdminOrYonetim();
  if (!auth.ok) return auth;

  const id = String(formData.get("id") ?? "").trim() || null;
  const parsed = bankAccountSchema.safeParse({
    bankName: formData.get("bankName"),
    branchName: formData.get("branchName"),
    accountName: formData.get("accountName"),
    iban: formData.get("iban"),
    currency: formData.get("currency") || "TRY",
    isDefault: formData.get("isDefault") === "true" || formData.get("isDefault") === "on",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(" · ") };
  }

  const data = parsed.data;

  try {
    if (data.isDefault) {
      await prisma.companyBankAccount.updateMany({
        where: { isActive: true, ...(id ? { NOT: { id } } : {}) },
        data: { isDefault: false },
      });
    }

    if (id) {
      await prisma.companyBankAccount.update({
        where: { id },
        data: {
          bankName: data.bankName,
          branchName: data.branchName,
          accountName: data.accountName,
          iban: normalizeIban(data.iban),
          currency: data.currency,
          isDefault: data.isDefault,
        },
      });
    } else {
      const maxSort = await prisma.companyBankAccount.aggregate({
        where: { isActive: true },
        _max: { sortOrder: true },
      });
      await prisma.companyBankAccount.create({
        data: {
          bankName: data.bankName,
          branchName: data.branchName,
          accountName: data.accountName,
          iban: normalizeIban(data.iban),
          currency: data.currency,
          isDefault: data.isDefault,
          sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
        },
      });
    }

    revalidatePath("/modul/ayarlar");
    return { ok: true };
  } catch (err) {
    console.error("Banka hesabı kaydedilemedi:", err);
    return { ok: false, error: "Banka hesabı kaydedilemedi." };
  }
}

export async function deleteCompanyBankAccount(id: string) {
  const auth = await requireAdminOrYonetim();
  if (!auth.ok) return auth;

  try {
    await prisma.companyBankAccount.update({
      where: { id },
      data: { isActive: false, isDefault: false },
    });
    revalidatePath("/modul/ayarlar");
    return { ok: true };
  } catch {
    return { ok: false, error: "Banka hesabı silinemedi." };
  }
}

export async function setDefaultCompanyBankAccount(id: string) {
  const auth = await requireAdminOrYonetim();
  if (!auth.ok) return auth;

  try {
    await prisma.$transaction([
      prisma.companyBankAccount.updateMany({
        where: { isActive: true },
        data: { isDefault: false },
      }),
      prisma.companyBankAccount.update({
        where: { id, isActive: true },
        data: { isDefault: true },
      }),
    ]);
    revalidatePath("/modul/ayarlar");
    return { ok: true };
  } catch {
    return { ok: false, error: "Varsayılan hesap güncellenemedi." };
  }
}
