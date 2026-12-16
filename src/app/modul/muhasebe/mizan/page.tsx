import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageAccess } from "@/lib/auth";
import MizanRaporuTab from "../components/MizanRaporuTab";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE } from "@/lib/ui-classes";

export const metadata = {
  title: "Mizan",
};

export default async function MizanPage() {
  await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);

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
        <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Mizan</h1>
        <p className={`mt-1 text-sm ${ERP_MUTED}`}>Dönem borç / alacak hareketleri ve kalan bakiyeler.</p>
      </header>
      <MizanRaporuTab />
    </div>
  );
}
