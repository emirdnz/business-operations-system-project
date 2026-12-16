"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { companySettingsId } from "@/lib/settings-service";
import { z } from "zod";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { LOGO_SCALES } from "@/lib/logo-fit";

const companySettingsSchema = z.object({
  companyName: z.string().min(2, "Firma ünvanı en az 2 karakter olmalıdır.").max(FIELD_LIMITS.NAME, "Firma ünvanı çok uzun.").trim(),
  contactName: z.string().max(FIELD_LIMITS.SHORT, "Yetkili adı çok uzun.").optional().transform((s) => s?.trim() || "—"),
  phone: z.string().max(20, "Telefon çok uzun.").optional().transform((s) => s?.trim() || "—"),
  landline: z.string().max(20, "Sabit hat çok uzun.").optional().transform((s) => s?.trim() || "—"),
  extension: z.string().max(5, "Dahili çok uzun.").optional().transform((s) => s?.trim() || "—"),
  email: z.string().max(FIELD_LIMITS.EMAIL, "E-posta çok uzun.").optional().transform((s) => {
    const trimmed = s?.trim();
    if (!trimmed || trimmed === "—") return "—";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new Error("Geçerli bir e-posta adresi giriniz.");
    }
    return trimmed;
  }),
  taxOffice: z.string().max(FIELD_LIMITS.TAX_OFFICE, "Vergi dairesi çok uzun.").optional().transform((s) => s?.trim() || "—"),
  taxNumber: z.string().max(FIELD_LIMITS.TAX_NUMBER, "Vergi no çok uzun.").optional().transform((s) => s?.trim() || "—"),
  address: z.string().max(FIELD_LIMITS.ADDRESS, "Adres çok uzun.").optional().transform((s) => s?.trim() || "—"),
  mersisNo: z.string().max(16, "Mersis no çok uzun.").optional().transform((s) => s?.trim() || "—"),
});

export async function saveCompanySettings(formData: FormData) {
  const { session } = await requireRole([...ADMIN_ROLES]);
  if (!session) {
    return { ok: false, error: "Yetkiniz bulunmuyor." };
  }
  const { isDemo } = demoFilter(session);
  const settingsId = companySettingsId(isDemo);

  const rawData = {
    companyName: String(formData.get("companyName") ?? ""),
    contactName: String(formData.get("contactName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    landline: String(formData.get("landline") ?? ""),
    extension: String(formData.get("extension") ?? ""),
    email: String(formData.get("email") ?? ""),
    taxOffice: String(formData.get("taxOffice") ?? ""),
    taxNumber: String(formData.get("taxNumber") ?? ""),
    address: String(formData.get("address") ?? ""),
    mersisNo: String(formData.get("mersisNo") ?? ""),
  };

  const parsed = companySettingsSchema.safeParse(rawData);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((i) => i.message).join(" · ");
    return { ok: false, error: errorMsg };
  }

  const logoFile = formData.get("logo") as File | null;
  const removeLogo = formData.get("removeLogo") === "true";

  let logoData: string | null | undefined = undefined;
  if (removeLogo) {
    logoData = null;
  } else if (logoFile && logoFile.size > 0) {
    try {
      const bytes = await logoFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      logoData = `data:${logoFile.type};base64,${buffer.toString("base64")}`;
    } catch (e) {
      console.error("Logo base64 conversion error:", e);
      return { ok: false, error: "Logo görseli işlenirken bir hata oluştu." };
    }
  }

  const rawScale = formData.get("logoScale");
  let logoScale: number | undefined = undefined;
  if (rawScale !== null) {
    const n = Number(rawScale);
    if (!LOGO_SCALES.some((s) => s.value === n)) {
      return { ok: false, error: "Geçersiz logo boyutu." };
    }
    logoScale = n;
  }

  const dataToSave = {
    ...parsed.data,
    ...(logoData !== undefined ? { logo: logoData } : {}),
    ...(logoScale !== undefined ? { logoScale } : {}),
  };

  try {
    await prisma.companySettings.upsert({
      where: { id: settingsId },
      update: dataToSave,
      create: {
        id: settingsId,
        ...dataToSave,
      },
    });

    revalidatePath("/modul/ayarlar");
    revalidatePath("/modul/crm");
    return { ok: true };
  } catch (err: any) {
    console.error("Firma ayarları kaydedilemedi:", err);
    return { ok: false, error: "Veritabanı kaydı sırasında bir hata oluştu." };
  }
}
