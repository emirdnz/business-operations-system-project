"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession, getSession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  clearLoginFailures,
  findUserForLogin,
  loginLockedMinutes,
  recordLoginFailure,
} from "@/lib/login-lookup";
import { loginSchema, parseForm, passwordSchema } from "@/lib/validation";

export type LoginState = { error?: string; success?: boolean; nextUrl?: string };

async function istemciAdresi(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "yerel";
}

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = parseForm(loginSchema, {
    firstName: String(formData.get("firstName") ?? ""),
    lastName: String(formData.get("lastName") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.ok) return { error: parsed.error };
  const isim = `${parsed.data.firstName} ${parsed.data.lastName}`;
  const adres = await istemciAdresi();
  const kilit = loginLockedMinutes(isim, adres);
  if (kilit !== null) {
    return { error: `Çok fazla hatalı deneme. ${kilit} dakika sonra tekrar deneyin.` };
  }
  const user = await findUserForLogin(parsed.data.firstName, parsed.data.lastName, parsed.data.password);
  if (!user) {
    recordLoginFailure(isim, adres);
    await prisma.auditLog.create({
      data: {
        userId: "-",
        userName: isim.slice(0, 120),
        userRole: "-",
        action: "LOGIN_HATALI",
        resource: "System",
        resourceId: "-",
        details: { ip: adres },
      },
    });
    return { error: "Ad, soyad veya şifre hatalı." };
  }
  clearLoginFailures(isim, adres);
  if (user.role === "PORTAL") return { error: "Müşteri portalı henüz açık değil. Firmayla iletişime geçin." };

  await createSession(user.id);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.fullName || user.email,
      userRole: user.role,
      action: "LOGIN",
      resource: "System",
      resourceId: user.id,
      details: { ip: adres }
    }
  });

  const next = String(formData.get("next") ?? "").trim();
  let nextUrl = "/";
  if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/giris")) {
    nextUrl = next;
  }
  
  return { success: true, nextUrl };
}

export async function logout() {
  await destroySession();
  redirect("/giris");
}

export type PasswordChangeState = { error?: string; success?: boolean };

export async function changeOwnPassword(
  _prev: PasswordChangeState,
  formData: FormData,
): Promise<PasswordChangeState> {
  const session = await getSession();
  if (!session) return { error: "Oturumunuz kapanmış. Yeniden giriş yapın." };

  const mevcut = String(formData.get("currentPassword") ?? "");
  const yeni = String(formData.get("newPassword") ?? "");
  const tekrar = String(formData.get("newPasswordRepeat") ?? "");
  if (!mevcut) return { error: "Mevcut şifrenizi yazın." };
  const kontrol = passwordSchema.safeParse(yeni);
  if (!kontrol.success) return { error: kontrol.error.issues[0]?.message ?? "Yeni şifre geçersiz." };
  if (yeni !== tekrar) return { error: "Yeni şifre ile tekrarı aynı değil." };
  if (yeni === mevcut) return { error: "Yeni şifre mevcut şifreyle aynı olamaz." };

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user || !user.active) return { error: "Kullanıcı bulunamadı." };
  if (!verifyPassword(mevcut, user.passwordHash)) return { error: "Mevcut şifre hatalı." };

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(yeni) } });
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      userName: user.fullName || user.email,
      userRole: user.role,
      action: "SIFRE_DEGISTI",
      resource: "User",
      resourceId: user.id,
      details: { not: "Kullanıcı kendi şifresini değiştirdi" },
    },
  });
  return { success: true };
}
