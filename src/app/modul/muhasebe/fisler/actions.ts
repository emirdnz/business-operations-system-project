"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { createFisStandalone } from "@/lib/muhasebe-fis";
import { VOUCHER_TYPES, type VoucherType, type VoucherLineInput } from "./voucher-constants";
import type { QuotePartyType } from "@/lib/quote-party";
import { formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";

const MUHASEBE_ROLES = FINANCE_ROLES;

const MAX_FIS_SATIRI = 500;

const fisPayloadSchema = z.object({
  date: z.string().trim().max(40).optional(),
  description: z.string().trim().max(FIELD_LIMITS.DESCRIPTION, `Açıklama en fazla ${FIELD_LIMITS.DESCRIPTION} karakter olabilir.`).optional(),
  partyId: z.string().trim().max(FIELD_LIMITS.CODE).nullish(),
  lines: z
    .array(
      z.object({
        accountCode: z.string().trim().max(FIELD_LIMITS.CODE, `Hesap kodu en fazla ${FIELD_LIMITS.CODE} karakter olabilir.`),
        debit: z.coerce.number().min(0, "Borç negatif olamaz.").max(FIELD_LIMITS.MONEY, "Borç tutarı çok büyük.").catch(0),
        credit: z.coerce.number().min(0, "Alacak negatif olamaz.").max(FIELD_LIMITS.MONEY, "Alacak tutarı çok büyük.").catch(0),
        description: z.string().trim().max(FIELD_LIMITS.DESCRIPTION).optional(),
      }),
    )
    .max(MAX_FIS_SATIRI, `Bir fişte en fazla ${MAX_FIS_SATIRI} satır olabilir.`)
    .optional(),
});

export async function createMuhasebeFisi(payload: {
  date: string;
  type: VoucherType;
  description?: string;
  partyType?: QuotePartyType | null;
  partyId?: string | null;
  lines: VoucherLineInput[];
}): Promise<{ ok: boolean; error?: string; fisNo?: string }> {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);

  const type = payload.type;
  if (!VOUCHER_TYPES.some((t) => t.value === type)) {
    return { ok: false, error: "Geçersiz fiş tipi." };
  }

  const kontrol = fisPayloadSchema.safeParse(payload);
  if (!kontrol.success) return { ok: false, error: formatZodError(kontrol.error) };
  payload = { ...payload, ...kontrol.data } as typeof payload;

  const date = payload.date ? new Date(payload.date) : new Date();
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: "Geçersiz fiş tarihi." };
  }

  let customerId: string | null = null;
  let supplierId: string | null = null;
  const partyId = payload.partyId?.trim() || null;
  const partyType = payload.partyType ?? null;

  if (partyId && partyType) {
    if (partyType === "MUSTERI") {
      const c = await prisma.customer.findFirst({
        where: { id: partyId, deletedAt: null, isDemo: demo.isDemo },
        select: { id: true },
      });
      if (!c) return { ok: false, error: "Seçilen müşteri bulunamadı." };
      customerId = c.id;
    } else if (partyType === "TEDARIKCI") {
      const s = await prisma.supplier.findFirst({
        where: { id: partyId, deletedAt: null, isDemo: demo.isDemo },
        select: { id: true },
      });
      if (!s) return { ok: false, error: "Seçilen tedarikçi bulunamadı." };
      supplierId = s.id;
    } else {
      return { ok: false, error: "Geçersiz cari tipi." };
    }
  }

  let fisNo: string;
  try {
    const fis = await createFisStandalone({
      tarih: date,
      fisTipi: type,
      kaynakModul: "MUHASEBE",
      aciklama: payload.description,
      customerId,
      supplierId,
      isDemo: demo.isDemo,
      createdById: session?.id ?? null,
      satirlar: (payload.lines || []).map((l) => ({
        hesapKodu: l.accountCode,
        borc: Number(l.debit) || 0,
        alacak: Number(l.credit) || 0,
        aciklama: l.description,
      })),
    });
    fisNo = fis.fisNo;
  } catch (error: unknown) {
    return { ok: false, error: error instanceof Error ? error.message : "Fiş kaydedilemedi." };
  }

  revalidatePath("/modul/muhasebe/fisler");
  revalidatePath("/modul/muhasebe/mizan");
  revalidatePath("/modul/muhasebe");
  return { ok: true, fisNo };
}

export async function softDeleteMuhasebeFisi(id: string) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  if (session.role !== "ADMIN") return { ok: false as const, error: "Sadece ADMIN fiş silebilir." };

  const fis = await prisma.fisBaslik.findUnique({ where: { id }, select: { id: true, kaynakModul: true } });
  if (!fis) return { ok: false as const, error: "Fiş bulunamadı." };
  if (fis.kaynakModul !== "MUHASEBE") {
    return {
      ok: false as const,
      error: "Bu fiş başka bir modülden otomatik oluşturuldu; kaynak belgeyi düzeltin.",
    };
  }

  await prisma.fisBaslik.update({ where: { id }, data: { deletedAt: new Date() } });

  revalidatePath("/modul/muhasebe/fisler");
  revalidatePath("/modul/muhasebe/mizan");
  return { ok: true as const };
}
