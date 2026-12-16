import Link from "next/link";
import { ArrowLeft, Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import NewInvoiceForm from "./NewInvoiceForm";

export const dynamic = "force-dynamic";

export default async function FaturaYeniPage() {
  const { scope } = await requirePageAccess(["YONETIM", "ADMIN", "MUHASEBE"]);

  const customers = await prisma.customer.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: { not: "KAYBEDILMIS" },
    },
    select: { id: true, companyName: true, code: true, paymentTermDays: true },
    orderBy: { companyName: "asc" },
  });

  const suppliers = await prisma.supplier.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: { not: "PASIF" },
    },
    select: { id: true, companyName: true, code: true, paymentTermDays: true },
    orderBy: { companyName: "asc" },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/modul/fatura" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-emerald-600">
        <ArrowLeft className="h-4 w-4" />
        Faturalara Dön
      </Link>

      <header className="mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-zinc-100 shadow-sm">
          <Receipt className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Yeni Fatura Ekle</h1>
          <p className="text-sm text-slate-500">Manuel fatura kaydı oluşturun</p>
        </div>
      </header>

      <NewInvoiceForm customers={customers} suppliers={suppliers} />
    </div>
  );
}
