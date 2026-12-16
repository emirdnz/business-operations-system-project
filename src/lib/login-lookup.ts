import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { foldText } from "@/lib/list-search";

export function loginNameKey(input: string): string {
  return foldText(input.trim().replace(/\s+/g, " "));
}

let sahteOzet: string | null = null;
function zamanlamaDengesi(sifre: string) {
  sahteOzet ??= hashPassword("zamanlama-dengesi");
  verifyPassword(sifre, sahteOzet);
}

export async function findUserForLogin(firstName: string, lastName: string, password: string) {
  const anahtar = loginNameKey(`${firstName} ${lastName}`);
  if (!anahtar) return null;
  const kullanicilar = await prisma.user.findMany({
    where: { active: true },
    select: { id: true, email: true, fullName: true, role: true, passwordHash: true },
  });
  const adaylar = kullanicilar.filter((u) => loginNameKey(u.fullName ?? "") === anahtar);
  if (adaylar.length === 0) {
    zamanlamaDengesi(password);
    return null;
  }
  for (const u of adaylar) {
    if (verifyPassword(password, u.passwordHash)) return u;
  }
  return null;
}

export async function isLoginNameTaken(fullName: string, exceptUserId?: string): Promise<boolean> {
  const anahtar = loginNameKey(fullName);
  const kullanicilar = await prisma.user.findMany({ select: { id: true, fullName: true } });
  return kullanicilar.some((u) => u.id !== exceptUserId && loginNameKey(u.fullName ?? "") === anahtar);
}

const PENCERE_MS = 10 * 60 * 1000;
const AZAMI_HATA = 5;
const denemeler = new Map<string, { sayi: number; ilk: number }>();

function anahtarOf(isim: string, adres: string) {
  return `${loginNameKey(isim)}|${adres}`;
}

export function loginLockedMinutes(isim: string, adres: string): number | null {
  const k = denemeler.get(anahtarOf(isim, adres));
  if (!k) return null;
  const gecen = Date.now() - k.ilk;
  if (gecen > PENCERE_MS) {
    denemeler.delete(anahtarOf(isim, adres));
    return null;
  }
  return k.sayi >= AZAMI_HATA ? Math.max(1, Math.ceil((PENCERE_MS - gecen) / 60000)) : null;
}

export function recordLoginFailure(isim: string, adres: string) {
  const a = anahtarOf(isim, adres);
  const k = denemeler.get(a);
  if (!k || Date.now() - k.ilk > PENCERE_MS) denemeler.set(a, { sayi: 1, ilk: Date.now() });
  else k.sayi += 1;
}

export function clearLoginFailures(isim: string, adres: string) {
  denemeler.delete(anahtarOf(isim, adres));
}
