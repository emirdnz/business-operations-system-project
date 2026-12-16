import Link from "next/link";
import { Archive, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import LogTable from "./LogTable";

export const dynamic = "force-dynamic";

export default async function LogIzlemePage() {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM"]);
  const { isDemo } = demoFilter(session);

  const users = await prisma.user.findMany({
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
    },
    orderBy: { fullName: "asc" }
  });

  const logs = await prisma.auditLog.findMany({
    where: { isDemo },
    orderBy: { createdAt: "desc" },
    take: 1000
  });

  return (
    <div className="space-y-6 max-w-[1600px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Archive className="h-6 w-6 text-emerald-600 dark:text-emerald-500" />
            Log İzleme ve Denetim
          </h1>
          <p className="text-slate-500 dark:text-zinc-400">
            Sistemdeki kullanıcı işlemlerini, girişleri ve veri değişikliklerini detaylı olarak inceleyin.
          </p>
        </div>
        {session?.role === "ADMIN" && (
          <Link
            href="/modul/log-izleme/silinenler"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            Silinen Kayıtlar
          </Link>
        )}
      </div>

      <LogTable initialLogs={logs} users={users} />
    </div>
  );
}
