import Link from "next/link";
import { ArrowLeft, Scissors, AlertTriangle, Boxes, TrendingDown, History } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { sharedScope } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { materialCategory } from "@/lib/constants";
import NewToolForm from "./NewToolForm";
import MovementButtons from "./MovementButtons";
import EditToolModal from "./EditToolModal";
import { ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

export default async function KesiciTakimPage() {
  const { session } = await requirePageAccess([
    "ADMIN",
    "YONETIM",
    "URETIM_SEFI",
    "DEPO",
    "OPERATOR",
  ]);
  const shared = sharedScope(session);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const materials = await prisma.material.findMany({
    where: { category: { in: ["KESICI_TAKIM", "SARF"] }, deletedAt: null, ...shared },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const ids = materials.map((m) => m.id);
  const consumeAgg = await prisma.stockMovement.aggregate({
    where: { materialId: { in: ids }, type: "CIKIS", date: { gte: startOfMonth } },
    _sum: { quantity: true },
  });

  const critical = materials.filter((m) => m.criticalLevel > 0 && m.currentStock <= m.criticalLevel);
  const consumed = consumeAgg._sum.quantity ?? 0;

  const cards = [
    { label: "Takım/Sarf Çeşidi", value: String(materials.length), icon: Boxes, color: "from-slate-500 to-slate-700" },
    { label: "Kritik Seviyede", value: String(critical.length), icon: AlertTriangle, color: "from-rose-500 to-red-600" },
    { label: "Bu Ay Tüketim", value: String(consumed), icon: TrendingDown, color: "from-amber-500 to-orange-600" },
  ];

  return (
    <div className={ERP_PAGE}>
      <Link href="/" className={`mb-6 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}>
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-600 to-slate-800 text-zinc-100">
            <Scissors className="h-6 w-6" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Kesici Takım & Sarf</h1>
            <p className={`text-sm ${ERP_MUTED}`}>Insert, freze, matkap ve sarf malzeme stok/tüketim takibi</p>
          </div>
        </div>
        <NewToolForm />
      </header>

      {critical.length > 0 && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold text-amber-900 dark:text-amber-300">
              {critical.length} kalem kritik stok seviyesinde
            </p>
            <p className="mt-0.5 text-sm text-amber-800/80 dark:text-amber-400/80">
              {critical
                .slice(0, 5)
                .map((m) => `${m.code} (${m.currentStock}/${m.criticalLevel} ${m.unit})`)
                .join(" · ")}
              {critical.length > 5 ? ` · +${critical.length - 5} daha` : ""}
            </p>
          </div>
        </div>
      )}

      <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={ERP_CARD_PAD}>
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-zinc-100`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className={`text-2xl font-bold ${ERP_HEADING}`}>{c.value}</p>
              <p className={`text-sm ${ERP_MUTED}`}>{c.label}</p>
            </div>
          );
        })}
      </section>

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Stok Kodu</th>
              <th>Ad</th>
              <th>Kategori</th>
              <th>Stok</th>
              <th>Kritik</th>
              <th className="text-right">Hareket</th>
              <th className="text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {materials.map((m) => {
              const cat = materialCategory(m.category);
              const isCritical = m.criticalLevel > 0 && m.currentStock <= m.criticalLevel;
              return (
                <tr key={m.id} className={isCritical ? "bg-rose-50/40 dark:bg-rose-500/10" : undefined}>
                  <td className={`font-mono text-xs ${ERP_MUTED}`}>{m.code}</td>
                  <td className={`font-medium ${ERP_HEADING}`}>{m.name}</td>
                  <td><Badge className={cat.badge}>{cat.label}</Badge></td>
                  <td className={`font-semibold ${isCritical ? "text-rose-600 dark:text-rose-400" : ""}`}>
                    {m.currentStock} {m.unit}
                    {isCritical && <AlertTriangle className="ml-1 inline h-3 w-3" />}
                  </td>
                  <td className={ERP_MUTED}>{m.criticalLevel || "—"}</td>
                  <td><div className="flex justify-end"><MovementButtons materialId={m.id} name={m.name} unit={m.unit} currentStock={m.currentStock} /></div></td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/modul/stok/${m.id}`}
                        className="erp-btn-ghost rounded p-1.5"
                        title="Geçmişi Gör"
                      >
                        <History className="h-4 w-4" />
                      </Link>
                      <EditToolModal material={m} />
                    </div>
                  </td>
                </tr>
              );
            })}
            {materials.length === 0 && (
              <tr><td colSpan={7} className="!py-12 text-center text-[var(--color-text-muted)]">Henüz kesici takım/sarf malzeme yok.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
