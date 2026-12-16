import Link from "next/link";
import { ArrowLeft, Banknote, Clock, AlertTriangle, ArrowRightLeft, Trash2, RotateCw } from "lucide-react";
import { Badge } from "@/components/Badge";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { FINANCE_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";
import NewCheckForm from "./NewCheckForm";
import { buildCariPartyList } from "@/lib/quote-party";
import { OPEN_INVOICE_WHERE } from "@/lib/cari-balance";
import { TEDARIKCI_BORC_TIPLERI } from "@/lib/fatura-yonu";
import { CIRO_EDILDI, KARSILIKSIZ } from "@/lib/cari-etki";
import { fmtMultiCurrency } from "@/lib/format";
import { fmtMoney } from "@/lib/money";
import CheckListClient from "./CheckListClient";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

export default async function CekSenetPage() {
  const { session } = await requirePageAccess([...FINANCE_VIEW_ROLES]);
  const scope = demoFilter(session);

  const movements = await prisma.financialMovement.findMany({
    where: {
      isDemo: scope.isDemo,
      deletedAt: null,
      method: {
        in: ["CEK", "SENET"],
      },
    },
    include: {
      customer: { select: { companyName: true } },
      supplier: { select: { companyName: true } },
      cirolar: {
        where: { deletedAt: null },
        select: { supplier: { select: { companyName: true } }, invoice: { select: { invoiceNo: true } } },
      },
    },
    orderBy: {
      dueDate: "asc",
    },
  });

  const acikAlis = await prisma.invoice.findMany({
    where: { isDemo: scope.isDemo, deletedAt: null, type: { in: TEDARIKCI_BORC_TIPLERI }, supplierId: { not: null }, ...OPEN_INVOICE_WHERE },
    orderBy: { dueDate: "asc" },
    select: {
      id: true,
      invoiceNo: true,
      supplierId: true,
      currency: true,
      totalAmount: true,
      payments: { where: { deletedAt: null }, select: { amount: true } },
    },
  });
  const alisFaturalari = acikAlis.map((f) => ({
    id: f.id,
    invoiceNo: f.invoiceNo,
    supplierId: f.supplierId!,
    currency: f.currency,
    kalan: Math.round((Number(f.totalAmount) - f.payments.reduce((s, p) => s + Number(p.amount), 0)) * 100) / 100,
  }));

  const alinanPortfoy: Record<string, number> = {};
  const ciroEdilen: Record<string, number> = {};
  const verilenBeklemede: Record<string, number> = {};
  const ekle = (k: Record<string, number>, birim: string, t: number) => {
    k[birim] = (k[birim] ?? 0) + t;
  };
  let nearestDueDate: Date | null = null;

  for (const mv of movements) {
    const amt = Number(mv.amount) || 0;
    if (mv.direction === "GELIR") {
      if (mv.category === "Portföyde") {
        ekle(alinanPortfoy, mv.currency, amt);
      } else if (mv.category === "Ciro Edildi") {
        ekle(ciroEdilen, mv.currency, amt);
      }
    } else if (mv.direction === "GIDER") {
      if (mv.category === "Beklemede" || mv.category === "Portföyde") {
        ekle(verilenBeklemede, mv.currency, amt);
      }
    }

    if (!mv.settled && mv.dueDate && mv.category !== CIRO_EDILDI && mv.category !== KARSILIKSIZ) {
      const d = new Date(mv.dueDate);
      if (!nearestDueDate || d < nearestDueDate) {
        nearestDueDate = d;
      }
    }
  }

  let nearestDueDateText = "Aktif işlem yok";
  if (nearestDueDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffTime = nearestDueDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    const formattedDate = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" }).format(nearestDueDate);
    if (diffDays < 0) {
      nearestDueDateText = `${formattedDate} (Gecikti: ${Math.abs(diffDays)} gün)`;
    } else if (diffDays === 0) {
      nearestDueDateText = `${formattedDate} (Bugün)`;
    } else {
      nearestDueDateText = `${formattedDate} (${diffDays} gün sonra)`;
    }
  }

  const kartYazi = (k: Record<string, number>) =>
    Object.keys(k).some((c) => c !== "TRY") ? fmtMultiCurrency(k) : fmtMoney(k.TRY ?? 0);
  const cards = [
    { label: "Alınan Çekler Portföyü", value: kartYazi(alinanPortfoy), icon: Banknote, color: "from-sky-500 to-blue-600" },
    { label: "Ciro Edilen Çekler", value: kartYazi(ciroEdilen), icon: ArrowRightLeft, color: "from-emerald-500 to-green-600" },
    { label: "Verilen Çekler (Vadeli)", value: kartYazi(verilenBeklemede), icon: Banknote, color: "from-rose-500 to-pink-600" },
    { label: "En Yakın Vade", value: nearestDueDateText, icon: Clock, color: "from-amber-500 to-orange-600" },
  ];

  const customers = await prisma.customer.findMany({
    where: { deletedAt: null, isDemo: scope.isDemo },
    select: { id: true, code: true, companyName: true },
  });
  const suppliers = await prisma.supplier.findMany({
    where: { deletedAt: null, isDemo: scope.isDemo },
    select: { id: true, code: true, companyName: true },
  });

  const cariParties = buildCariPartyList(customers, suppliers);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
          <ArrowLeft className="h-4 w-4" />
          Genel Bakış
        </Link>
        <NewCheckForm parties={cariParties} />
      </div>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-zinc-100">
          <Banknote className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Çek & Senet İşlemleri</h1>
          <p className="text-sm text-slate-500">Müşterilerden alınan çekler, tedarikçilere verilen çeklerin vadeleri ve ciro takipleri</p>
        </div>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="erp-card rounded-2xl p-5">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)] tracking-tight leading-tight">{c.value}</p>
              <p className="text-sm text-slate-500 mt-1">{c.label}</p>
            </div>
          );
        })}
      </section>

      <CheckListClient 
        movements={movements.map((m) => ({
          ...m,
          amount: Number(m.amount),
          exchangeRate: m.exchangeRate ? Number(m.exchangeRate) : null,
        }))} 
        parties={cariParties} 
        alisFaturalari={alisFaturalari}
      />
    </div>
  );
}
