import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

const PUBLIC_PREFIXES = ["/giris", "/api/auth", "/kurulum"];

function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
  const token = req.cookies.get(SESSION_COOKIE)?.value ?? null;

  let sessionValid = false;
  let sessionInvalid = false;

  if (token) {
    const payload = await verifySessionToken(token);
    if (payload) sessionValid = true;
    else sessionInvalid = true;
  }

  if (!isPublic && !sessionValid) {
    const url = req.nextUrl.clone();
    url.pathname = "/giris";
    url.searchParams.set("next", pathname);
    const res = NextResponse.redirect(url);
    if (sessionInvalid) clearSessionCookie(res);
    return res;
  }

  const res = NextResponse.next();
  if (sessionInvalid) clearSessionCookie(res);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
