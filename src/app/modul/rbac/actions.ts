"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { requireRole } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/roles";
import { createUserSchema, passwordSchema, userRoleEnum, formatZodError } from "@/lib/validation";
import { getAuditActor } from "@/lib/audit-context";
import { isLoginNameTaken } from "@/lib/login-lookup";

async function kullaniciYonetimiYetkisi() {
  const sonuc = await requireRole([...ADMIN_ROLES]);
  if (sonuc.session.role !== "ADMIN") {
    return { hata: "Kullanıcı yönetimi yalnızca ADMIN yetkisiyle yapılabilir." as const };
  }
  return { session: sonuc.session };
}

export async function createUser(formData: FormData) {
  const yetki = await kullaniciYonetimiYetkisi();
  if ("hata" in yetki) return { ok: false, error: yetki.hata };

  const parsed = createUserSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    fullName: String(formData.get("fullName") ?? "").trim(),
    role: String(formData.get("role") ?? "OPERATOR"),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };

  const { email, fullName, role, password } = parsed.data;

  if (await isLoginNameTaken(fullName)) {
    return {
      ok: false,
      error: "Bu ad soyadla bir kullanıcı zaten var. Girişte karışmaması için farklı yazın (örn. ikinci adı ekleyin).",
    };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, error: "Bu e-posta zaten kayıtlı." };
  }

  const silinmis = await prisma.user.findFirst({
    where: { email, deletedAt: { not: null } },
    select: { fullName: true },
  });
  if (silinmis) {
    return {
      ok: false,
      error:
        `Bu e-posta silinmiş bir kullanıcıya ait (${silinmis.fullName}). ` +
        `Aynı adresle yeni kayıt açılamaz; farklı bir kullanıcı adı seçin.`,
    };
  }

  const olusan = await prisma.user.create({
    data: { email, fullName, role, passwordHash: hashPassword(password) },
  });

  await yetkiDegisikligiLogla("KULLANICI_OLUSTURULDU", olusan.id, {
    kullanici: fullName,
    email,
    rol: role,
  });

  revalidatePath("/modul/rbac");
  return { ok: true };
}

export async function toggleUserActive(id: string, active: boolean) {
  const yetki = await kullaniciYonetimiYetkisi();
  if ("hata" in yetki) return { ok: false, error: yetki.hata };
  const me = yetki.session;
  if (me.id === id) {
    return { ok: false, error: "Kendi hesabınızı pasifleştiremezsiniz." };
  }

  if (!active && (await sonAdminMi(id))) {
    return { ok: false, error: "Sistemdeki son ADMIN pasifleştirilemez." };
  }

  const oncesi = await prisma.user.findUnique({
    where: { id },
    select: { fullName: true },
  });

  await prisma.user.update({ where: { id }, data: { active } });
  await yetkiDegisikligiLogla(
    active ? "KULLANICI_AKTIF_EDILDI" : "KULLANICI_PASIFLESTIRILDI",
    id,
    { kullanici: oncesi?.fullName ?? null },
  );
  revalidatePath("/modul/rbac");
  return { ok: true };
}

async function yetkiDegisikligiLogla(
  action: string,
  hedefId: string,
  details: Record<string, unknown>,
) {
  const actor = getAuditActor();
  if (!actor) return;
  try {
    await prisma.auditLog.create({
      data: {
        userId: actor.id,
        userName: actor.name ?? null,
        userRole: actor.role,
        action,
        resource: "User",
        resourceId: hedefId,
        details,
        isDemo: actor.isDemo,
      },
    });
  } catch (err) {
    console.warn("[audit] yetki değişikliği kaydedilemedi:", err);
  }
}

async function sonAdminMi(userId: string): Promise<boolean> {
  const hedef = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (hedef?.role !== "ADMIN") return false;
  const adminSayisi = await prisma.user.count({ where: { role: "ADMIN", active: true } });
  return adminSayisi <= 1;
}

export async function updateUserRole(id: string, role: string) {
  const yetki = await kullaniciYonetimiYetkisi();
  if ("hata" in yetki) return { ok: false, error: yetki.hata };

  const parsed = userRoleEnum.safeParse(role);
  if (!parsed.success) return { ok: false, error: "Geçersiz rol." };

  if (yetki.session.id === id && parsed.data !== "ADMIN") {
    return { ok: false, error: "Kendi rolünüzü ADMIN dışına çıkaramazsınız." };
  }
  if (parsed.data !== "ADMIN" && (await sonAdminMi(id))) {
    return { ok: false, error: "Sistemdeki son ADMIN'in rolü düşürülemez." };
  }

  const oncesi = await prisma.user.findUnique({
    where: { id },
    select: { role: true, fullName: true },
  });

  await prisma.user.update({ where: { id }, data: { role: parsed.data } });
  await yetkiDegisikligiLogla("KULLANICI_ROL_DEGISTI", id, {
    kullanici: oncesi?.fullName ?? null,
    oncekiRol: oncesi?.role ?? null,
    yeniRol: parsed.data,
  });
  revalidatePath("/modul/rbac");
  return { ok: true };
}

export async function resetUserPassword(id: string, formData: FormData) {
  const yetki = await kullaniciYonetimiYetkisi();
  if ("hata" in yetki) return { ok: false, error: yetki.hata };

  const parsed = passwordSchema.safeParse(String(formData.get("password") ?? ""));
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };

  const kullanici = await prisma.user.findUnique({
    where: { id },
    select: { id: true, fullName: true },
  });
  if (!kullanici) return { ok: false, error: "Kullanıcı bulunamadı." };

  await prisma.user.update({ where: { id }, data: { passwordHash: hashPassword(parsed.data) } });
  await yetkiDegisikligiLogla("KULLANICI_SIFRE_SIFIRLANDI", id, {
    kullanici: kullanici.fullName,
  });
  revalidatePath("/modul/rbac");
  return { ok: true };
}

export async function softDeleteUser(id: string) {
  const yetki = await kullaniciYonetimiYetkisi();
  if ("hata" in yetki) return { ok: false, error: yetki.hata };

  if (yetki.session.id === id) {
    return { ok: false, error: "Kendi hesabınızı silemezsiniz." };
  }
  if (await sonAdminMi(id)) {
    return { ok: false, error: "Sistemdeki son ADMIN silinemez." };
  }

  await prisma.user.update({
    where: { id },
    data: { deletedAt: new Date(), active: false },
  });
  revalidatePath("/modul/rbac");
  return { ok: true };
}
