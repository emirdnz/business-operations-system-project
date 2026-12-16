import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { demoFilter } from "@/lib/demo-scope";
import { withViewer } from "@/lib/role-flags";
import { setAuditActor } from "@/lib/audit-context";
import { LOCALE_COOKIE } from "@/lib/i18n/dictionary";
import {
  SESSION_COOKIE,
  SESSION_ABSOLUTE_MAX_AGE,
  SESSION_IDLE_MAX_AGE,
  signSessionPayload,
  verifySessionToken,
} from "@/lib/session-token";

if (!process.env.AUTH_SECRET) {
  throw new Error("KRİTİK HATA: AUTH_SECRET zorunludur, sistem başlatılamıyor!");
}

export { verifySessionToken } from "@/lib/session-token";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

async function writeSessionCookie(userId: string, issuedAt: number): Promise<number> {
  const now = Date.now();
  const exp = Math.min(
    now + SESSION_IDLE_MAX_AGE * 1000,
    issuedAt + SESSION_ABSOLUTE_MAX_AGE * 1000,
  );
  const remainingMs = Math.max(0, exp - now);

  const token = await signSessionPayload({ sub: userId, exp, iat: issuedAt });
  const c = await cookies();
  c.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.max(1, Math.ceil(remainingMs / 1000)),
  });
  return remainingMs;
}

export async function createSession(userId: string): Promise<void> {
  await writeSessionCookie(userId, Date.now());
  (await cookies()).delete(LOCALE_COOKIE);
}

export async function renewSession(): Promise<number | null> {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.active) return null;

  return writeSessionCookie(payload.sub, payload.iat);
}

export async function destroySession(): Promise<void> {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
  c.delete(LOCALE_COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.active) return null;
  if (user.role === "PORTAL") return null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}

export async function requireScope(): Promise<{ session: SessionUser; scope: { isDemo: boolean } }> {
  const session = await getSession();
  if (!session) throw new Error("Oturum gerekli.");
  return { session, scope: demoFilter(session) };
}

export async function requireRole(
  allowedRoles: string[],
): Promise<{ session: SessionUser; scope: { isDemo: boolean } }> {
  const { session, scope } = await requireScope();
  if (!allowedRoles.includes(session.role)) {
    redirect("/?error=YetkisizErisim");
  }
  setAuditActor({
    id: session.id,
    name: session.fullName || session.email || null,
    role: session.role,
    isDemo: scope.isDemo,
  });
  return { session, scope };
}

export async function requirePageAccess(
  allowedRoles: string[],
): Promise<{ session: SessionUser; scope: { isDemo: boolean } }> {
  return requireRole(withViewer(allowedRoles));
}
