import Link from "next/link";
import { ArrowLeft, ClipboardCheck, Clock, CheckCircle2, DollarSign, Trash2, Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { PURCHASE_VIEW_ROLES } from "@/lib/role-flags";
import NewRequestForm from "./NewRequestForm";
import FormDraftRows from "@/components/FormDraftRows";
import { buildCariPartyList } from "@/lib/quote-party";
import EditRequestModal from "./EditRequestModal";
import DeleteRequestButton from "./DeleteRequestButton";
import { Badge } from "@/components/Badge";
import { fmtMultiCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

function paraBirimiYazi(currency: string) {
  return currency === "TRY" ? "TL" : currency;
}

export default async function SatinAlmaPage() {
  await requirePageAccess([...PURCHASE_VIEW_ROLES]);
  const requests = await prisma.purchaseRequest.findMany({
    include: { material: true },
    orderBy: { createdAt: "desc" },
  });

  const materials = await prisma.material.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" }
  });

  const suppliers = await prisma.supplier.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, companyName: true },
    orderBy: { companyName: "asc" }
  });

  const customers = await prisma.customer.findMany({
    where: { deletedAt: null },
    select: { id: true, code: true, companyName: true },
    orderBy: { companyName: "asc" }
  });

  const cariParties = buildCariPartyList(customers, suppliers);

  const pendingCount = requests.filter((r) => r.status === "Onay Bekliyor").length;
  const approvedCount = requests.filter((r) => r.status === "Onaylandı").length;
  const purchasedCount = requests.filter((r) => r.status === "Satın Alındı").length;

  const hacim: Record<string, number> = {};
  for (const r of requests) {
    const val = Number(r.cost);
    if (!isNaN(val)) hacim[r.currency] = (hacim[r.currency] ?? 0) + val;
  }
  const hacimYazi = Object.keys(hacim).length ? fmtMultiCurrency(hacim) : "0 TL";

  const cards = [
    { label: "Bekleyen Onay", value: `${pendingCount} Talep`, icon: Clock, color: "from-amber-500 to-orange-600" },
    { label: "Onaylanan / Siparişte", value: `${approvedCount} Sipariş`, icon: ClipboardCheck, color: "from-sky-500 to-blue-600" },
    { label: "Tamamlanan", value: `${purchasedCount} Kalem`, icon: CheckCircle2, color: "from-emerald-500 to-green-600" },
    { label: "Toplam Talep Hacmi", value: hacimYazi, icon: DollarSign, color: "from-rose-500 to-pink-600" },
  ];

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
          <ArrowLeft className="h-4 w-4" />
          Genel Bakış
        </Link>
        <NewRequestForm materials={materials} parties={cariParties} />
      </div>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-zinc-100">
          <ClipboardCheck className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">Satın Alma Talepleri</h1>
          <p className="text-sm text-slate-500">Tezgah elmasları, hammadde ve sarf malzeme satın alma onayları</p>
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
              <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)]">{c.value}</p>
              <p className="text-sm text-slate-500">{c.label}</p>
            </div>
          );
        })}
      </section>

      <div className="overflow-x-auto erp-card rounded-2xl">
        <table className="w-full min-w-[850px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Talep No</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tarih</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Talep Edilen Malzeme</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Miktar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Departman</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Öngörülen Tutar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Öncelik</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Durum</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
            </tr>
          </thead>
          <tbody>
            <FormDraftRows kind="satinAlma" colSpan={9} hasRecords={requests.length > 0} emptyText={`Satın alma talebi bulunamadı. "Yeni Satın Alma Talebi" butonuyla talep ekleyebilirsiniz.`} />
            {requests.map((r) => {
              const priorityColor =
                r.priority === "Acil"
                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950/30 dark:text-rose-400"
                  : "bg-slate-100 text-slate-800 dark:bg-neutral-800 dark:text-neutral-400";
              const statusColor =
                r.status === "Onay Bekliyor"
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400"
                  : r.status === "Onaylandı"
                  ? "bg-sky-100 text-sky-800 dark:bg-sky-950/30 dark:text-sky-400"
                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400";
              return (
                <tr key={r.id} className="transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-mono font-bold text-xs dark:border-[var(--color-panel-border)] text-sky-600 dark:text-sky-400">
                    {r.requestNo || "—"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-mono text-xs dark:border-[var(--color-panel-border)] text-slate-400">
                    {fmtDate(r.date)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-medium text-slate-700 dark:text-[var(--color-text)] dark:border-[var(--color-panel-border)]">
                    <div className="flex flex-col">
                      <span>{r.material?.name || r.itemName || "Belirtilmedi"}</span>
                      {(r.material?.code || r.note) && (
                        <span className="text-xs text-slate-400 mt-0.5 font-normal">
                          {r.material?.code ? `Stok Kodu: ${r.material.code}` : `Not: ${r.note}`}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-600 dark:text-[var(--color-text)] dark:border-[var(--color-panel-border)]">
                    {r.qty}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-500 dark:text-slate-400 dark:border-[var(--color-panel-border)]">
                    {r.department}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-bold text-slate-850 dark:text-[var(--color-heading)] dark:border-[var(--color-panel-border)]">
                    {Number(r.cost).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {paraBirimiYazi(r.currency)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <Badge className={priorityColor}>{r.priority}</Badge>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <Badge className={statusColor}>{r.status}</Badge>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-right dark:border-[var(--color-panel-border)]">
                    <div className="flex items-center justify-end gap-1">
                      <a
                        href={`/modul/satin-alma/${r.id}/yazdir`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-white/10 dark:hover:text-emerald-400 transition"
                        title="Yazdır"
                      >
                        <Printer className="h-4 w-4" />
                      </a>
                      <EditRequestModal request={{ ...r, cost: Number(r.cost) }} materials={materials} parties={cariParties} />
                      <DeleteRequestButton requestId={r.id} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
