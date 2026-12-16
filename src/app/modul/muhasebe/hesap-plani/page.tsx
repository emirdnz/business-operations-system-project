import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma as db } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import HesapPlaniTab from "../components/HesapPlaniTab";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE } from "@/lib/ui-classes";

export const metadata = {
  title: "Hesap Planı",
};

export default async function HesapPlaniPage() {
  await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);

  const hesaplar = await db.hesapPlani.findMany({
    orderBy: { kodu: "asc" },
  });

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
        <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Hesap Planı</h1>
        <p className={`mt-1 text-sm ${ERP_MUTED}`}>Tek düzen hesap planı — kod, ad, bakiye karakteri.</p>
      </header>
      <HesapPlaniTab hesaplar={hesaplar} />
    </div>
  );
}
