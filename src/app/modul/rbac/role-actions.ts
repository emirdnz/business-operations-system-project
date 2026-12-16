"use server";

import { requireRole } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/roles";

export async function assertRbacAdmin() {
  return requireRole([...ADMIN_ROLES]);
}
