import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import {
  canEdit,
  isReadOnlyRole,
  EDIT_ROLES,
  editRolesForModule,
} from "@/lib/role-flags";

export {
  VIEWER_ROLE,
  EDIT_ROLES,
  ADMIN_ROLES,
  FINANCE_ROLES,
  STOCK_ROLES,
  PRODUCTION_ROLES,
  QUALITY_ROLES,
  editRolesForModule,
  isReadOnlyRole,
  isModuleReadOnly,
  canMutate,
  withViewer,
  canEdit,
  hasRole,
  ROLE_MODULE_READ_ONLY,
} from "@/lib/role-flags";

export type SystemRoleInfo = {
  roleKey: string;
  label: string;
  isSystem: true;
  canEdit: boolean;
  readOnly: boolean;
  editModulesNote: string;
};

export function getSystemRoles(): SystemRoleInfo[] {
  return ROLES.map((r) => ({
    roleKey: r.value,
    label: r.label,
    isSystem: true as const,
    canEdit: canEdit(r.value),
    readOnly: isReadOnlyRole(r.value),
    editModulesNote: isReadOnlyRole(r.value)
      ? "Salt okuma"
      : canEdit(r.value)
        ? `Yazma: ${EDIT_ROLES.join(", ")}`
        : "Özel modül (requireRole + STOCK/PRODUCTION/QUALITY)",
  }));
}

export function getRoleLabel(roleKey: string): string {
  return ROLES.find((r) => r.value === roleKey)?.label ?? roleKey;
}

export function writeRoles(moduleSlug?: string | null): string[] {
  return editRolesForModule(moduleSlug);
}

export async function ensureRoleConfigs() {
  for (const r of ROLES) {
    await prisma.roleConfig.upsert({
      where: { roleKey: r.value },
      update: { label: r.label, permissions: [] },
      create: {
        roleKey: r.value,
        label: r.label,
        permissions: [],
        isSystem: true,
      },
    });
  }
}
