import Link from "next/link";
import { BookOpen, FileSpreadsheet, Scale, Link2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE } from "@/lib/ui-classes";
import PendingInvoicesPanel from "./PendingInvoicesPanel";
import PendingPaymentsPanel from "./PendingPaymentsPanel";
import { finMethod } from "@/lib/constants";
import { faturaTipEtiketi, musteriTarafi } from "@/lib/fatura-yonu";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Muhasebe",
};

const CARDS = [
  {
    href: "/modul/muhasebe/fisler",
    title: "Fiş İşlemleri",
    desc: "Manuel mahsup, tahsilat, tediye — cari bağlı.",
    icon: FileSpreadsheet,
  },
  {
    href: "/modul/muhasebe/hesap-plani",
    title: "Hesap Planı",
    desc: "TDHP hesap kodları ve bakiye karakteri.",
    icon: BookOpen,
  },
  {
    href: "/modul/muhasebe/mizan",
    title: "Mizan",
    desc: "Dönem borç / alacak ve kalan bakiyeler.",
    icon: Scale,
  },
  {
    href: "/modul/muhasebe/cari-esleme",
    title: "Cari Hesap Eşleme",
    desc: "Müşteri 120 / tedarikçi 320 hesap kodları.",
    icon: Link2,
  },
] as const;

export default async function MuhasebeHubPage() {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const scope = demoFilter(session);

  const bekleyenler = await prisma.invoice.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      status: "KESILDI",
      type: { in: ["SATIS", "ALIS", "IADE", "FASON_TEVKIFAT"] },
      muhasebeFisi: { is: null },
    },
    orderBy: { issueDate: "desc" },
    take: 50,
    select: {
      id: true,
      invoiceNo: true,
      issueDate: true,
      totalAmount: true,
      type: true,
      currency: true,
      customerId: true,
      customer: { select: { companyName: true, muhasebeKodu: true } },
      supplier: { select: { companyName: true, muhasebeKodu: true, giderHesapKodu: true } },
    },
  });

  const bekleyenFaturalar = bekleyenler.map((f) => {
    const alis = !musteriTarafi(f);
    const taraf = alis ? f.supplier : f.customer;
    return {
      id: f.id,
      invoiceNo: f.invoiceNo,
      issueDate: new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(f.issueDate),
      tutar: Number(f.totalAmount),
      tip: alis ? ("ALIS" as const) : ("SATIS" as const),
      etiket: faturaTipEtiketi(f),
      cari: taraf?.companyName ?? "—",
      muhasebeKodu: taraf?.muhasebeKodu ?? null,
      giderHesapKodu: alis ? (f.supplier?.giderHesapKodu ?? null) : null,
      paraBirimi: f.currency || "TRY",
    };
  });

  const bekleyenOdemeler = await prisma.financialMovement.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      AND: [
        { OR: [{ invoicePaymentId: { not: null } }, { ciroKaynakId: { not: null } }] },
        { OR: [{ category: null }, { category: { not: "Karşılıksız" } }] },
      ],
      muhasebeFisleri: { none: { deletedAt: null } },
    },
    orderBy: { date: "desc" },
    take: 50,
    select: {
      id: true,
      date: true,
      amount: true,
      currency: true,
      direction: true,
      method: true,
      description: true,
      invoiceId: true,
      customer: { select: { companyName: true, muhasebeKodu: true } },
      supplier: { select: { companyName: true, muhasebeKodu: true } },
    },
  });
  const bekleyenOdemeListesi = bekleyenOdemeler.map((m) => {
    const taraf = m.direction === "GIDER" ? (m.supplier ?? m.customer) : (m.customer ?? m.supplier);
    return {
      id: m.id,
      tarih: new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(m.date),
      tutar: Number(m.amount),
      paraBirimi: m.currency || "TRY",
      yon: m.direction === "GIDER" ? ("GIDER" as const) : ("GELIR" as const),
      yontem: finMethod(m.method).label,
      aciklama: (m.description ?? "Fatura ödemesi").replace(/^Fatura (Tahsilatı|Ödemesi):\s*/, ""),
      invoiceId: m.invoiceId,
      cari: taraf?.companyName ?? "—",
      muhasebeKodu: taraf?.muhasebeKodu ?? null,
    };
  });

  return (
    <div className={ERP_PAGE}>
      <header className="mb-6">
        <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Muhasebe</h1>
        <p className={`mt-1 text-sm ${ERP_MUTED}`}>
          Defter işlemleri — fiş, hesap planı, mizan ve cari eşleme.
        </p>
      </header>

      <PendingInvoicesPanel faturalar={bekleyenFaturalar} />
      <PendingPaymentsPanel odemeler={bekleyenOdemeListesi} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CARDS.map(({ href, title, desc, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-xl border border-slate-200/90 bg-white/70 p-4 transition hover:border-sky-300 hover:bg-sky-50/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-sky-500/40 dark:hover:bg-sky-500/5"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition group-hover:bg-sky-500/15 group-hover:text-sky-600 dark:bg-white/10 dark:text-slate-300">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className={`text-sm font-semibold ${ERP_HEADING}`}>{title}</h2>
                <p className={`mt-0.5 text-xs ${ERP_MUTED}`}>{desc}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
