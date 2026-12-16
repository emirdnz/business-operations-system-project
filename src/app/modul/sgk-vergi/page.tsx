import Link from "next/link";
import { ArrowLeft, Calendar, DollarSign, AlertCircle, Clock, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import NewTaxForm from "./NewTaxForm";
import { deleteTaxSchedule, toggleTaxStatus } from "./actions";
import { Badge } from "@/components/Badge";
import { requirePageAccess } from "@/lib/auth";
import { FINANCE_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

export default async function SgkVergiPage() {
  const { session } = await requirePageAccess([...FINANCE_VIEW_ROLES]);
  const scope = demoFilter(session);

  const taxes = await prisma.taxSchedule.findMany({
    where: { isDemo: scope.isDemo },
    orderBy: { dueDate: "asc" },
  });

  const unpaid = taxes.filter((t) => t.status === "Ödenmedi");
  const paid = taxes.filter((t) => t.status === "Ödendi");

  let paidSum = 0;
  for (const t of paid) {
    const val = Number(t.amount);
    if (!isNaN(val)) paidSum += val;
  }

  let nearestDateStr = "—";
  if (unpaid.length > 0) {
    nearestDateStr = fmtDate(unpaid[0].dueDate);
  }

  const cards = [
    { label: "Bu Ayki Beyannameler", value: `${taxes.length} Yükümlülük`, icon: Calendar, color: "from-sky-500 to-blue-600" },
    { label: "Ödenen Toplam", value: `${paidSum.toLocaleString("tr-TR")} TL`, icon: DollarSign, color: "from-emerald-500 to-green-600" },
    { label: "Yaklaşan Vade", value: `${unpaid.length} Beyanname`, icon: Clock, color: "from-amber-500 to-orange-600" },
    { label: "En Yakın Son Gün", value: nearestDateStr, icon: AlertCircle, color: "from-rose-500 to-red-600" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600">
          <ArrowLeft className="h-4 w-4" />
          Genel Bakış
        </Link>
        <NewTaxForm />
      </div>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-zinc-100">
          <Calendar className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">SGK & Vergi Takvimi</h1>
          <p className="text-sm text-slate-500">Resmi vergi, beyanname, KDV ve SGK prim ödeme takibi</p>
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
        <table className="w-full min-w-[800px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400 dark:bg-[var(--color-input)]">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Belge / Tahakkuk</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Yükümlülük Adı</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Son Ödeme Günü</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Tutar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Durum</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 font-medium dark:border-[var(--color-panel-border)]">Açıklama / Aksiyon</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-5 py-3.5 text-right font-medium dark:border-[var(--color-panel-border)]">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {taxes.map((t) => {
              const statusColor =
                t.status === "Ödenmedi"
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400"
                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400";
              return (
                <tr key={t.id} className="transition hover:bg-slate-50 dark:hover:bg-[var(--color-input)]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-mono text-xs dark:border-[var(--color-panel-border)] text-slate-400">
                    {t.id}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-medium text-slate-700 dark:text-[var(--color-text)] dark:border-[var(--color-panel-border)]">
                    {t.name}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-slate-500 dark:text-slate-400 dark:border-[var(--color-panel-border)] font-mono text-xs">
                    {fmtDate(t.dueDate)}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 font-bold text-slate-800 dark:text-[var(--color-heading)] dark:border-[var(--color-panel-border)]">
                    {Number(t.amount).toLocaleString("tr-TR")} TL
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 dark:border-[var(--color-panel-border)]">
                    <form action={toggleTaxStatus.bind(null, t.id)}>
                      <button type="submit" className="transition hover:opacity-80" title="Durumu Değiştir">
                        <Badge className={statusColor}>{t.status}</Badge>
                      </button>
                    </form>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-xs text-slate-500 dark:text-slate-400 dark:border-[var(--color-panel-border)]">
                    {t.notes ?? "—"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-5 py-4 text-right dark:border-[var(--color-panel-border)]">
                    <div className="flex justify-end">
                      <form action={deleteTaxSchedule.bind(null, t.id)}>
                        <button
                          type="submit"
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/20 transition"
                          title="Sil"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {taxes.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-16 text-center text-slate-400">
                  Resmi vergi/prim planı bulunamadı. "Yeni Vergi / SGK Kalemi" butonuyla ekleyebilirsiniz.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
