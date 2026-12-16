import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import CariEslemeClient from "./CariEslemeClient";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE } from "@/lib/ui-classes";

export const metadata = {
  title: "Cari Hesap Eşleme",
};

export default async function CariEslemePage() {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const scope = demoFilter(session);

  const [customers, suppliers] = await Promise.all([
    prisma.customer.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: {
        id: true,
        code: true,
        companyName: true,
        accountCode: true,
        muhasebeKodu: true,
      },
    }),
    prisma.supplier.findMany({
      where: { isDemo: scope.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: {
        id: true,
        code: true,
        companyName: true,
        accountCode: true,
        muhasebeKodu: true,
        giderHesapKodu: true,
      },
    }),
  ]);

  return (
    <div className={ERP_PAGE}>
      <Link
        href="/modul/muhasebe"
        className={`mb-4 inline-flex items-center gap-1 text-xs transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Muhasebe
      </Link>
      <header className="mb-5">
        <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Cari Hesap Eşleme</h1>
        <p className={`mt-1 text-sm ${ERP_MUTED}`}>
          Müşteri → 120.01.xxx · tedarikçi → 320.01.xxx. Kayıt hesap planına da işlenir.
        </p>
      </header>
      <CariEslemeClient customers={customers} suppliers={suppliers} />
    </div>
  );
}
