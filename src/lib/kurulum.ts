import { prisma } from "@/lib/prisma";

export async function kurulumGerekli(): Promise<boolean> {
  const adminSayisi = await prisma.user.count({ where: { role: "ADMIN", active: true } });
  return adminSayisi === 0;
}
