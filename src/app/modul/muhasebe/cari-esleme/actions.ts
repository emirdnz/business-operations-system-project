"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import {
  suggestCariAccountCode,
  isCariAccountCode,
  CUSTOMER_ROOT,
  SUPPLIER_ROOT,
} from "@/lib/account-code";
import { normalizeSearchText } from "@/lib/search";
import { z } from "zod";
import { formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";

const MUHASEBE_ROLES = FINANCE_ROLES;

const hesapKodu = (zorunluMesaj?: string) =>
  z
    .string()
    .optional()
    .transform((s) => (s ?? "").trim().replace(/\s/g, ""))
    .refine((s) => !zorunluMesaj || s.length > 0, zorunluMesaj ?? "")
    .refine(
      (s) => s.length <= FIELD_LIMITS.CODE,
      `Hesap kodu en fazla ${FIELD_LIMITS.CODE} karakter olabilir.`,
    );

const cariEslemeSchema = z.object({
  partyType: z.enum(["MUSTERI", "TEDARIKCI"], { message: "Geçersiz cari." }),
  id: z.string().trim().min(1, "Geçersiz cari.").max(FIELD_LIMITS.CODE, "Geçersiz cari."),
  accountCode: hesapKodu("Hesap kodu zorunlu."),
  giderHesapKodu: hesapKodu(),
});

function ustKirilim(kodu: string): string | null {
  const parcalar = kodu.split(".");
  if (parcalar.length < 2) return null;
  const ust = parcalar.slice(0, parcalar.length - 1).join(".");
  return ust && ust !== kodu ? ust : null;
}

async function ensureHesapPlani(kodu: string, adi: string, bakiyeKarakteri: "BORC" | "ALACAK") {
  const existing = await prisma.hesapPlani.findUnique({ where: { kodu } });
  if (existing) {
    await prisma.hesapPlani.update({
      where: { kodu },
      data: { adi, calismaDurumu: "AKTIF" },
    });
    return;
  }
  await prisma.hesapPlani.create({
    data: {
      kodu,
      adi,
      bakiyeKarakteri,
      anaHesapKodu: ustKirilim(kodu),
      calismaDurumu: "AKTIF",
    },
  });
}

export async function updateCariAccountCode(formData: FormData) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);

  const parsed = cariEslemeSchema.safeParse({
    partyType: formData.get("partyType") ?? undefined,
    id: formData.get("id") ?? undefined,
    accountCode: formData.get("accountCode") ?? undefined,
    giderHesapKodu: formData.get("giderHesapKodu") ?? undefined,
  });
  if (!parsed.success) return { ok: false as const, error: formatZodError(parsed.error) };

  const { partyType, id, accountCode } = parsed.data;
  const giderHesapKodu = parsed.data.giderHesapKodu ?? "";

  if (partyType === "TEDARIKCI" && giderHesapKodu) {
    const hesap = await prisma.hesapPlani.findUnique({
      where: { kodu: giderHesapKodu },
      select: { calismaDurumu: true },
    });
    if (!hesap) {
      return {
        ok: false as const,
        error: `${giderHesapKodu} hesap planında yok. Önce Hesap Planı ekranından tanımlayın.`,
      };
    }
    if (hesap.calismaDurumu !== "AKTIF") {
      return { ok: false as const, error: `${giderHesapKodu} pasif bir hesap.` };
    }
  }

  if (partyType === "MUSTERI") {
    const c = await prisma.customer.findFirst({
      where: { id, deletedAt: null, isDemo: demo.isDemo },
      select: { id: true, companyName: true, code: true },
    });
    if (!c) return { ok: false as const, error: "Müşteri bulunamadı." };

    await prisma.customer.update({
      where: { id: c.id },
      data: {
        accountCode,
        muhasebeKodu: accountCode,
        searchIndex: normalizeSearchText(`${c.companyName} ${c.code} ${accountCode}`),
      },
    });
    await ensureHesapPlani(accountCode, c.companyName, "BORC");
  } else {
    const s = await prisma.supplier.findFirst({
      where: { id, deletedAt: null, isDemo: demo.isDemo },
      select: { id: true, companyName: true, code: true },
    });
    if (!s) return { ok: false as const, error: "Tedarikçi bulunamadı." };

    await prisma.supplier.update({
      where: { id: s.id },
      data: {
        accountCode,
        muhasebeKodu: accountCode,
        giderHesapKodu: giderHesapKodu || null,
        searchIndex: normalizeSearchText(`${s.companyName} ${s.code} ${accountCode}`),
      },
    });
    await ensureHesapPlani(accountCode, s.companyName, "ALACAK");
  }

  revalidatePath("/modul/muhasebe/cari-esleme");
  revalidatePath("/modul/muhasebe/hesap-plani");
  revalidatePath("/modul/muhasebe");
  return { ok: true as const };
}

export async function assignNextCariAccountCode(formData: FormData) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);

  const parsed = cariEslemeSchema
    .pick({ partyType: true, id: true })
    .safeParse({
      partyType: formData.get("partyType") ?? undefined,
      id: formData.get("id") ?? undefined,
    });
  if (!parsed.success) return { ok: false as const, error: formatZodError(parsed.error) };
  const { partyType, id } = parsed.data;

  if (partyType === "MUSTERI") {
    const c = await prisma.customer.findFirst({
      where: { id, deletedAt: null, isDemo: demo.isDemo },
      select: { id: true, companyName: true, code: true, accountCode: true },
    });
    if (!c) return { ok: false as const, error: "Müşteri bulunamadı." };
    const accountCode = isCariAccountCode(c.accountCode, CUSTOMER_ROOT)
      ? c.accountCode!
      : await suggestCariAccountCode("CUSTOMER", c.companyName);

    await prisma.customer.update({
      where: { id: c.id },
      data: {
        accountCode,
        muhasebeKodu: accountCode,
        searchIndex: normalizeSearchText(`${c.companyName} ${c.code} ${accountCode}`),
      },
    });
    await ensureHesapPlani(accountCode, c.companyName, "BORC");
    revalidatePath("/modul/muhasebe/cari-esleme");
    revalidatePath("/modul/muhasebe/hesap-plani");
    return { ok: true as const, accountCode };
  }

  const s = await prisma.supplier.findFirst({
    where: { id, deletedAt: null, isDemo: demo.isDemo },
    select: { id: true, companyName: true, code: true, accountCode: true },
  });
  if (!s) return { ok: false as const, error: "Tedarikçi bulunamadı." };
  const accountCode = isCariAccountCode(s.accountCode, SUPPLIER_ROOT)
    ? s.accountCode!
    : await suggestCariAccountCode("SUPPLIER", s.companyName);

  await prisma.supplier.update({
    where: { id: s.id },
    data: {
      accountCode,
      muhasebeKodu: accountCode,
      searchIndex: normalizeSearchText(`${s.companyName} ${s.code} ${accountCode}`),
    },
  });
  await ensureHesapPlani(accountCode, s.companyName, "ALACAK");
  revalidatePath("/modul/muhasebe/cari-esleme");
  revalidatePath("/modul/muhasebe/hesap-plani");
  return { ok: true as const, accountCode };
}
