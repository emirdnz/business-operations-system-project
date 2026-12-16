"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/auth";
import { ensureRoleConfigs } from "@/lib/roles";
import { kurulumGerekli } from "@/lib/kurulum";
import { emailSchema, formatZodError } from "@/lib/validation";
import { seedHesapPlani } from "../../../prisma/seed-hesap-plani";

export type KurulumState = { error?: string };

const metin = (ad: string, min: number, max: number) =>
  z.string().trim().min(min, `${ad} en az ${min} karakter olmalı.`).max(max, `${ad} çok uzun.`);
const istege = (max: number) => z.string().trim().max(max).optional().transform((v) => v || "—");

const kurulumSchema = z
  .object({
    companyName: metin("Firma adı", 2, 120),
    taxOffice: istege(80),
    taxNumber: istege(20),
    phone: istege(40),
    companyEmail: istege(120),
    address: istege(400),
    firstName: metin("Ad", 2, 60),
    lastName: metin("Soyad", 2, 60),
    email: emailSchema,
    password: z.string().min(8, "Yönetici şifresi en az 8 karakter olmalı.").max(200, "Şifre çok uzun."),
    password2: z.string(),
  })
  .refine((d) => d.password === d.password2, { message: "Şifreler aynı değil.", path: ["password2"] });

export async function kurulumuTamamla(_prev: KurulumState, formData: FormData): Promise<KurulumState> {
  const al = (k: string) => String(formData.get(k) ?? "");
  const parsed = kurulumSchema.safeParse({
    companyName: al("companyName"),
    taxOffice: al("taxOffice"),
    taxNumber: al("taxNumber"),
    phone: al("phone"),
    companyEmail: al("companyEmail"),
    address: al("address"),
    firstName: al("firstName"),
    lastName: al("lastName"),
    email: al("email").trim().toLowerCase(),
    password: al("password"),
    password2: al("password2"),
  });
  if (!parsed.success) return { error: formatZodError(parsed.error) };
  const d = parsed.data;

  let userId: string;
  try {
    userId = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 AS ok FROM pg_advisory_xact_lock(hashtext('ilk-kurulum'))`;
      const admin = await tx.user.count({ where: { role: "ADMIN", active: true } });
      if (admin > 0) throw new Error("KURULU");
      const ayni = await tx.user.findFirst({ where: { email: d.email }, select: { id: true } });
      if (ayni) throw new Error("Bu e-posta başka bir kullanıcıda kayıtlı; farklı bir e-posta yazın.");

      const firma = {
        companyName: d.companyName,
        taxOffice: d.taxOffice,
        taxNumber: d.taxNumber,
        phone: d.phone,
        email: d.companyEmail,
        address: d.address,
      };
      await tx.companySettings.upsert({ where: { id: "default" }, update: firma, create: { id: "default", ...firma } });

      const user = await tx.user.create({
        data: {
          email: d.email,
          fullName: `${d.firstName} ${d.lastName}`.replace(/\s+/g, " "),
          role: "ADMIN",
          passwordHash: hashPassword(d.password),
        },
        select: { id: true },
      });
      return user.id;
    });
  } catch (e) {
    const mesaj = e instanceof Error ? e.message : "Kurulum tamamlanamadı.";
    if (mesaj === "KURULU") return { error: "Kurulum zaten yapılmış. Giriş ekranından girin." };
    return { error: mesaj };
  }

  await ensureRoleConfigs().catch(() => {});
  await seedHesapPlani(prisma as unknown as PrismaClient).catch(() => {});

  await prisma.auditLog
    .create({ data: { userId, userName: `${d.firstName} ${d.lastName}`, userRole: "ADMIN", action: "KURULUM", resource: "System", resourceId: userId } })
    .catch(() => {});

  await createSession(userId);
  redirect("/");
}

export async function kurulumKontrol(): Promise<void> {
  if (!(await kurulumGerekli())) redirect("/giris");
}
