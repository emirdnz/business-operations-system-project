export const VIEWER_ROLE = "IZLEYICI";

export const EDIT_ROLES = [
  "ADMIN",
  "YONETIM",
  "MUHASEBE",
  "URETIM_SEFI",
  "SATIS",
] as const;

export type EditRole = (typeof EDIT_ROLES)[number];

export const ADMIN_ROLES = ["ADMIN", "YONETIM"] as const;

export const FINANCE_ROLES = ["ADMIN", "YONETIM", "MUHASEBE"] as const;

export const STOCK_ROLES = ["ADMIN", "YONETIM", "URETIM_SEFI", "DEPO"] as const;

export const PRODUCTION_ROLES = ["ADMIN", "YONETIM", "URETIM_SEFI"] as const;

export const QUALITY_ROLES = ["ADMIN", "YONETIM", "URETIM_SEFI", "OPERATOR"] as const;

export const ROLE_MODULE_READ_ONLY: Record<string, readonly string[]> = {
  MUHASEBE: ["siparis", "personel", "dashboard", "patron-ekrani", "raporlama"],
};

export function isReadOnlyRole(role?: string | null): boolean {
  return role === VIEWER_ROLE || role === "PORTAL";
}

export function isModuleReadOnly(
  role?: string | null,
  moduleSlug?: string | null,
): boolean {
  if (!role) return true;
  if (isReadOnlyRole(role)) return true;
  if (!moduleSlug) return false;
  return ROLE_MODULE_READ_ONLY[role]?.includes(moduleSlug) ?? false;
}

export function editRolesForModule(moduleSlug?: string | null): string[] {
  return EDIT_ROLES.filter((r) => !isModuleReadOnly(r, moduleSlug ?? null));
}

export function canMutate(role?: string | null, moduleSlug?: string | null): boolean {
  if (!role || isReadOnlyRole(role)) return false;
  if (moduleSlug && isModuleReadOnly(role, moduleSlug)) return false;
  return true;
}

export function withViewer(roles: readonly string[]): string[] {
  if (roles.includes(VIEWER_ROLE)) return [...roles];
  return [...roles, VIEWER_ROLE];
}

export function canEdit(role: string, moduleSlug?: string | null): boolean {
  if (!role || isReadOnlyRole(role)) return false;
  if (!(EDIT_ROLES as readonly string[]).includes(role)) return false;
  if (moduleSlug && isModuleReadOnly(role, moduleSlug)) return false;
  return true;
}

export function hasRole(role: string | null | undefined, allowed: readonly string[]): boolean {
  return !!role && allowed.includes(role);
}

export const FINANCE_VIEW_ROLES: readonly string[] = withViewer(FINANCE_ROLES);
export const QUOTE_VIEW_ROLES: readonly string[] = withViewer(ADMIN_ROLES);
export const ORDER_VIEW_ROLES: readonly string[] = withViewer(["ADMIN", "YONETIM", "SATIS", "MUHASEBE", "URETIM_SEFI"]);
export const CRM_VIEW_ROLES: readonly string[] = withViewer(["ADMIN", "YONETIM", "SATIS", "MUHASEBE", "URETIM_SEFI", "DEPO"]);
export const PURCHASE_VIEW_ROLES: readonly string[] = CRM_VIEW_ROLES;
export const REPORT_VIEW_ROLES: readonly string[] = withViewer(ADMIN_ROLES);
