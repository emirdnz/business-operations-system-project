import Link from "next/link";
import { ArrowLeft, AlertCircle, CheckCircle2, ArrowRightLeft, ShieldAlert, Trash2, Inbox } from "lucide-react";
import { prisma } from "@/lib/prisma";
import NewComplaintForm from "./NewComplaintForm";
import ComplaintFilters from "./ComplaintFilters";
import ComplaintStatusSelect from "./ComplaintStatusSelect";
import { deleteComplaint } from "./actions";
import { Prisma } from "@prisma/client";
import { ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";
import { fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

function parseDateParam(s?: string): Date | undefined {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export default async function SikayetIadePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const fromDate = parseDateParam(sp.from);
  const toDate = parseDateParam(sp.to);
  const toExclusive = toDate ? new Date(toDate.getTime() + 24 * 60 * 60 * 1000) : undefined;

  const where: Prisma.ComplaintWhereInput = {
    deletedAt: null,
    ...(query
      ? {
          OR: [
            { issue: { contains: query, mode: "insensitive" } },
            { actionTaken: { contains: query, mode: "insensitive" } },
            { customer: { companyName: { contains: query, mode: "insensitive" } } },
            { order: { orderNo: { contains: query, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(fromDate || toExclusive
      ? { date: { ...(fromDate ? { gte: fromDate } : {}), ...(toExclusive ? { lt: toExclusive } : {}) } }
      : {}),
  };

  const complaints = await prisma.complaint.findMany({
    where,
    include: { customer: true, order: { select: { orderNo: true } } },
    orderBy: { createdAt: "desc" },
  });

  const active = complaints.filter((c) => c.status === "İncelemede");
  const resolved = complaints.filter((c) => c.status === "Çözüldü");
  const returns = complaints.filter((c) => c.status === "İade Kabul");

  const cards = [
    { label: "Aktif Şikâyet", value: `${active.length} Açık Talep`, icon: ShieldAlert, color: "from-rose-500 to-red-600", bgGlow: "bg-rose-500/25 dark:bg-rose-500/10" },
    { label: "Çözümlenen", value: `${resolved.length} Kayıt`, icon: CheckCircle2, color: "from-emerald-500 to-teal-600", bgGlow: "bg-emerald-500/25 dark:bg-emerald-500/10" },
    { label: "İade Kabul Edilen", value: `${returns.length} Kayıt`, icon: ArrowRightLeft, color: "from-amber-500 to-orange-600", bgGlow: "bg-amber-500/25 dark:bg-amber-500/10" },
    { label: "Toplam Kayıt", value: `${complaints.length} Şikâyet`, icon: AlertCircle, color: "from-indigo-500 to-violet-600", bgGlow: "bg-indigo-500/25 dark:bg-indigo-500/10" },
  ];

  const customersData = await prisma.customer.findMany({
    select: { id: true, companyName: true, code: true, paymentTermDays: true },
    where: { deletedAt: null }
  });
  const formattedCustomers = customersData.map(c => ({
    id: c.id,
    partyType: "MUSTERI" as const,
    companyName: c.companyName || "İsimsiz Firma",
    code: c.code || "",
    paymentTermDays: c.paymentTermDays || 0,
    contactName: null
  }));

  const ordersData = await prisma.order.findMany({
    where: { deletedAt: null, customerId: { not: null } },
    select: { id: true, orderNo: true, customerId: true, createdAt: true, status: true },
    orderBy: { createdAt: "desc" },
  });
  const orderOptions = ordersData.map(o => ({
    id: o.id,
    orderNo: o.orderNo,
    customerId: o.customerId,
    createdAt: o.createdAt.toISOString(),
    status: String(o.status),
  }));

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-8 md:py-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Link 
          href="/" 
          className="group inline-flex w-fit items-center gap-2 rounded-full bg-white/50 px-4 py-2 text-sm font-medium text-slate-600 shadow-sm ring-1 ring-slate-900/5 backdrop-blur-md transition-all hover:bg-white hover:text-sky-600 hover:shadow-md dark:bg-zinc-900/50 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-zinc-800 dark:hover:text-sky-400"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          Genel Bakışa Dön
        </Link>
        <NewComplaintForm customers={formattedCustomers} orders={orderOptions} />
      </div>

      <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-5">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30">
            <div className="absolute inset-0 rounded-2xl bg-white/20 blur-xl transition-opacity hover:opacity-100 opacity-0 duration-500" />
            <AlertCircle className="h-8 w-8 relative z-10 drop-shadow-md" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>
              Şikâyet & <span className="text-rose-500">İade Yönetimi</span>
            </h1>
            <p className={`mt-1 text-sm ${ERP_MUTED}`}>
              Müşteri memnuniyetini artırmak için kalite şikayetlerini ve iade süreçlerini şeffafça yönetin.
            </p>
          </div>
        </div>
      </header>

      <section className="mb-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div 
              key={c.label} 
              className="erp-card erp-card-interactive group relative overflow-hidden rounded-3xl p-6"
            >
              <div className={`absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-100 opacity-60 ${c.bgGlow}`} />
              <div className="relative z-10 flex items-start justify-between">
                <div>
                  <p className={`text-sm font-medium ${ERP_MUTED}`}>{c.label}</p>
                  <p className={`mt-1 text-2xl font-bold tracking-tight ${ERP_HEADING}`}>{c.value}</p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${c.color} text-white shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      <div className="mb-5">
        <ComplaintFilters defaultQuery={query} defaultFrom={sp.from ?? ""} defaultTo={sp.to ?? ""} />
      </div>

      <div className={`${ERP_TABLE_WRAP} min-h-[400px] pb-24`}>
        <table className={`${ERP_TABLE} min-w-[950px]`}>
          <thead>
            <tr>
              <th className="!text-center">Tarih</th>
              <th className="!text-center">Müşteri</th>
              <th className="!text-center">İlgili Sipariş</th>
              <th className="!text-center">Hata Nedeni / Parça</th>
              <th className="!text-center">Miktar</th>
              <th className="!text-center">Durum</th>
              <th className="!text-center">Aksiyon / Karar</th>
              <th className="!text-center">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {complaints.map((c) => {
                return (
                  <tr key={c.id} className="group align-middle">
                    <td className="text-center text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {fmtDate(c.date)}
                    </td>
                    <td className="text-center">
                      <div className={`text-[13px] font-semibold ${ERP_HEADING}`}>
                        {c.customer?.companyName || "Belirtilmedi"}
                      </div>
                    </td>
                    <td className="text-center">
                      {c.order?.orderNo ? (
                        <span className="inline-flex items-center rounded-md bg-sky-100/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-700 dark:bg-sky-500/10 dark:text-sky-400">
                          {c.order.orderNo}
                        </span>
                      ) : (
                        <span className="text-[12px] italic text-slate-400 dark:text-zinc-500">—</span>
                      )}
                    </td>
                    <td className="text-center">
                      <div className="text-[13px] font-medium text-slate-700 dark:text-zinc-300">
                        {c.issue}
                      </div>
                    </td>
                    <td className="text-center">
                      <div className={`inline-flex items-center justify-center gap-1.5 text-[13px] font-bold ${ERP_HEADING}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-zinc-600" />
                        {c.quantity} <span className="text-[10px] font-medium text-slate-400">ADET</span>
                      </div>
                    </td>
                    <td className="text-center">
                      <ComplaintStatusSelect id={c.id} value={c.status} />
                    </td>
                    <td className="text-center">
                      <div className={`mx-auto max-w-[200px] truncate text-[12px] ${ERP_MUTED}`}>
                        {c.actionTaken || <span className="italic text-slate-400">İşlem bekleniyor</span>}
                      </div>
                    </td>
                    <td className="text-center">
                      <div className="flex justify-center transition-opacity">
                        <form action={deleteComplaint.bind(null, c.id) as any}>
                          <button
                            type="submit"
                            className="erp-btn-ghost inline-flex items-center justify-center rounded-md p-2 text-rose-500 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                            title="Kaydı Sil"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              
              {complaints.length === 0 && (
                <tr>
                  <td colSpan={8} className="!py-32 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-slate-400 dark:bg-zinc-800 dark:text-zinc-500">
                        <Inbox className="h-10 w-10" />
                      </div>
                      <h3 className={`mb-2 text-lg font-semibold ${ERP_HEADING}`}>Şikayet Kaydı Bulunamadı</h3>
                      <p className={`text-sm ${ERP_MUTED}`}>
                        {query || sp.from || sp.to
                          ? "Bu filtrelere uyan kayıt bulunamadı. Aramayı veya tarih aralığını değiştirmeyi deneyin."
                          : "Henüz sisteme işlenmiş bir kalite şikayeti veya iade kaydı bulunmuyor. Yeni kayıt ekleyerek başlayabilirsiniz."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
    </div>
  );
}
