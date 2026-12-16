"use client";

import { ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

type RoleRow = {
  roleKey: string;
  label: string;
  canEdit: boolean;
  readOnly: boolean;
  editModulesNote: string;
};

export default function RoleManager({ roles }: { roles: RoleRow[] }) {
  return (
    <div className={ERP_TABLE_WRAP}>
      <table className={ERP_TABLE}>
        <thead>
          <tr>
            <th>Rol Kodu</th>
            <th>Görünen Ad</th>
            <th>Yetki (kod)</th>
          </tr>
        </thead>
        <tbody>
          {roles.map((r) => (
            <tr key={r.roleKey}>
              <td className={`font-mono text-xs ${ERP_MUTED}`}>{r.roleKey}</td>
              <td className="font-medium">{r.label}</td>
              <td className={`text-xs ${ERP_MUTED}`}>
                {r.readOnly
                  ? "Salt okuma (IZLEYICI/PORTAL)"
                  : r.canEdit
                    ? "canEdit / EDIT_ROLES"
                    : r.editModulesNote}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-3 text-xs ${ERP_MUTED}`}>
        Yetkiler <code className="font-mono">src/lib/role-flags.ts</code> içinde tek
        kaynaktan yönetilir. Veritabanı permission alanı kullanılmaz.
      </p>
    </div>
  );
}
