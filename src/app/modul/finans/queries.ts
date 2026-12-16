"use server";

import { getCariSummary } from "@/lib/cari-balance";
import { getVadeSummary } from "@/lib/vade-dashboard";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";

export async function fetchCariSummary(isDemo: boolean) {
  await requireRole([...FINANCE_ROLES]);
  return getCariSummary(isDemo);
}

export async function fetchVadeSummary(isDemo: boolean) {
  await requireRole([...FINANCE_ROLES]);
  return getVadeSummary(isDemo);
}
