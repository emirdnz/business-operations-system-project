import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { Badge } from "@/components/Badge";
import { roleOption } from "@/lib/constants";
import NewUserForm from "./NewUserForm";
import UserActiveToggle from "./UserActiveToggle";
import UserRowActions from "./UserRowActions";
import RoleManager from "./RoleManager";
import { EDIT_ROLES, getSystemRoles } from "@/lib/roles";
import { ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

const MATRIX: { yetki: string; roller: string }[] = [
  { yetki: "Genel yazma (canEdit / EDIT_ROLES)", roller: EDIT_ROLES.join(", ") },
  { yetki: "Yönetim (ADMIN_ROLES)", roller: "ADMIN, YONETIM" },
  { yetki: "Finans / muhasebe (FINANCE_ROLES)", roller: "ADMIN, YONETIM, MUHASEBE" },
  { yetki: "Stok (STOCK_ROLES)", roller: "ADMIN, YONETIM, URETIM_SEFI, DEPO" },
  { yetki: "Üretim (PRODUCTION_ROLES)", roller: "ADMIN, YONETIM, URETIM_SEFI" },
  { yetki: "Kalite (QUALITY_ROLES)", roller: "ADMIN, YONETIM, URETIM_SEFI, OPERATOR" },
  { yetki: "Salt okuma", roller: "IZLEYICI, PORTAL" },
];

export default async function RbacPage() {
  const { session: me } = await requireRole(["ADMIN"]);

  const users = await prisma.user.findMany({ 
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, fullName: true, role: true, active: true } 
  });
  const roleRows = getSystemRoles();

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <Link
        href="/"
        className={`mb-6 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}
      >
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-zinc-100">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>
              Roller & Yetki (RBAC)
            </h1>
            <p className={`text-sm ${ERP_MUTED}`}>{users.length} kullanıcı</p>
          </div>
        </div>
        <NewUserForm />
      </header>

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Ad Soyad</th>
              <th>Kullanıcı adı</th>
              <th>Rol</th>
              <th>Durum</th>
              <th className="text-right">İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const role = roleOption(u.role);
              return (
                <tr key={u.id}>
                  <td className={`font-medium ${ERP_HEADING}`}>
                    {u.fullName}
                    {me?.id === u.id && (
                      <span className="ml-2 text-xs text-sky-500">(siz)</span>
                    )}
                  </td>
                  <td className={ERP_MUTED}>{u.email}</td>
                  <td>
                    <Badge className={role.badge}>{role.label}</Badge>
                  </td>
                  <td>
                    <UserActiveToggle
                      id={u.id}
                      active={u.active}
                      disabled={me?.id === u.id}
                    />
                  </td>
                  <td>
                    <UserRowActions
                      id={u.id}
                      fullName={u.fullName}
                      role={u.role}
                      kendisi={me?.id === u.id}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className={`mb-3 mt-10 text-lg font-semibold ${ERP_HEADING}`}>Rol Yönetimi</h2>
      <RoleManager roles={roleRows} />

      <h2 className={`mb-3 mt-10 text-lg font-semibold ${ERP_HEADING}`}>
        Yetki Matrisi
      </h2>
      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Yetki</th>
              <th>Roller</th>
            </tr>
          </thead>
          <tbody>
            {MATRIX.map((m) => (
              <tr key={m.yetki}>
                <td className={`font-medium ${ERP_HEADING}`}>{m.yetki}</td>
                <td className={ERP_MUTED}>{m.roller}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
