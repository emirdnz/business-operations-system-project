import Link from "next/link";
import { ArrowLeft, MonitorSmartphone, Users, ShieldCheck, Database, Activity } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter, sharedScope } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { roleOption } from "@/lib/constants";

export const dynamic = "force-dynamic";

function fmt(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(d);
}

export default async function PlatformPage() {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM"]);
  const scope = demoFilter(session);
  const shared = sharedScope(session);

  const [users, auditLogs, counts] = await Promise.all([
    prisma.user.findMany({ 
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, fullName: true, role: true, active: true } 
    }),
    prisma.auditLog.findMany({ where: shared, orderBy: { createdAt: "desc" }, take: 30 }),
    Promise.all([
      prisma.order.count({ where: { isDemo: scope.isDemo } }),
      prisma.customer.count({ where: { isDemo: scope.isDemo } }),
      prisma.material.count({ where: shared }),
      prisma.machine.count({ where: shared }),
    ]),
  ]);

  const [orderC, custC, matC, machC] = counts;
  const activeUsers = users.filter((u) => u.active).length;

  const roleDist = users.reduce<Record<string, number>>((acc, u) => {
    acc[u.role] = (acc[u.role] ?? 0) + 1;
    return acc;
  }, {});

  const stats = [
    { label: "Kullanıcı", value: `${activeUsers}/${users.length}`, icon: Users, color: "from-sky-500 to-blue-600" },
    { label: "Sipariş Kaydı", value: String(orderC), icon: Database, color: "from-emerald-500 to-green-600" },
    { label: "Müşteri", value: String(custC), icon: Database, color: "from-indigo-500 to-violet-600" },
    { label: "Makine / Malzeme", value: `${machC} / ${matC}`, icon: Database, color: "from-slate-500 to-slate-700" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-8 py-10">
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-600 to-slate-800 text-zinc-100">
          <MonitorSmartphone className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Erişim & Platform</h1>
          <p className="text-sm text-slate-500">Kullanıcı erişimi, sistem durumu ve denetim kaydı</p>
        </div>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="erp-card rounded-2xl p-5">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${s.color} text-zinc-100`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-xl font-bold text-slate-900">{s.value}</p>
              <p className="text-sm text-slate-500">{s.label}</p>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-800">
            <ShieldCheck className="h-5 w-5 text-sky-600" /> Kullanıcılar & Roller
          </h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {Object.entries(roleDist).map(([role, n]) => {
              const r = roleOption(role);
              return <Badge key={role} className={r.badge}>{r.label}: {n}</Badge>;
            })}
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto w-full">
<table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-2 font-medium">Kullanıcı</th>
                  <th className="whitespace-nowrap px-4 py-2 font-medium">Rol</th>
                  <th className="whitespace-nowrap px-4 py-2 font-medium">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const r = roleOption(u.role);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-2">
                        <p className="font-medium text-slate-800">{u.fullName}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2"><Badge className={r.badge}>{r.label}</Badge></td>
                      <td className="whitespace-nowrap px-4 py-2">
                        <Badge className={u.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}>
                          {u.active ? "Aktif" : "Pasif"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
</div>
          </div>
        </div>

        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-800">
            <Activity className="h-5 w-5 text-sky-600" /> Denetim Kaydı (Audit Log)
          </h2>
          <div className="space-y-2">
            {auditLogs.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-medium text-slate-700">{a.action} · {a.resource}</span>
                  <span className="text-xs text-slate-400">{fmt(a.createdAt)}</span>
                </div>
                {a.details && <p className="text-xs text-slate-500">{typeof a.details === 'string' ? a.details : JSON.stringify(a.details)}</p>}
              </div>
            ))}
            {auditLogs.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-400">
                Denetim kaydı yok. (İşlem geçmişi loglandıkça burada görünür.)
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
