import type { SessionUser } from "@/lib/auth";

export function isDemoUser(_user: SessionUser | null | undefined): boolean {
  return _user?.email === "demo";
}

export function demoFilter(_user: SessionUser | null | undefined): { isDemo: boolean } {
  return { isDemo: isDemoUser(_user) };
}

export function sharedScope(_user: SessionUser | null | undefined): { isDemo: boolean } {
  return { isDemo: isDemoUser(_user) };
}

export function financialScopeWhere(_user: SessionUser | null | undefined) {
  return { isDemo: isDemoUser(_user), deletedAt: null as Date | null };
}
