import Link from "next/link";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { financialScopeWhere } from "@/lib/demo-scope";
import { Suspense } from "react";
import ExportPanel from "./ExportPanel";
import { ERP_CARD, ERP_HEADING, ERP_MUTED } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

export default async function RaporlamaPage() {
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN"]);
  const finWhere = financialScopeWhere(session);

  const [orders, quotes, customers, movements] = await Promise.all([
    prisma.order.count({ where: { isDemo: scope.isDemo } }),
    prisma.quote.count({ where: { isDemo: scope.isDemo } }),
    prisma.customer.count({ where: { isDemo: scope.isDemo } }),
    prisma.financialMovement.count({ where: finWhere }),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-8 py-10">
      <Link href="/" className={`mb-6 inline-flex items-center gap-1.5 text-sm hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}>
        <ArrowLeft className="h-4 w-4" /> Genel Bakış
      </Link>

      <header className="mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-zinc-100">
          <BarChart3 className="h-6 w-6" />
        </div>
        <div>
          <h1 className={`text-2xl font-bold ${ERP_HEADING}`}>Raporlama & Analitik</h1>
          <p className={`text-sm ${ERP_MUTED}`}>PDF, Excel ve HTML dışa aktarım</p>
        </div>
      </header>

      <Link
        href="/modul/raporlama/patron-ekrani"
        className={`${ERP_CARD} mb-8 flex items-center justify-between rounded-2xl p-5 transition hover:ring-2 hover:ring-sky-400/40`}
      >
        <div>
          <p className={`font-semibold ${ERP_HEADING}`}>Patron Ekranı</p>
          <p className={`text-sm ${ERP_MUTED}`}>Vade yaşlandırma ve sipariş bazlı net kâr</p>
        </div>
        <span className="text-sm font-medium text-sky-600 dark:text-sky-400">Aç →</span>
      </Link>

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Sipariş", value: orders },
          { label: "Teklif", value: quotes },
          { label: "Müşteri", value: customers },
          { label: "Finans Hareketi", value: movements },
        ].map((s) => (
          <div key={s.label} className={`${ERP_CARD} rounded-xl p-4`}>
            <p className={`text-2xl font-bold ${ERP_HEADING}`}>{s.value}</p>
            <p className={`text-sm ${ERP_MUTED}`}>{s.label}</p>
          </div>
        ))}
      </div>

      <Suspense fallback={<div className="h-40 rounded-2xl erp-inset" />}>
        <ExportPanel />
      </Suspense>
    </div>
  );
}
