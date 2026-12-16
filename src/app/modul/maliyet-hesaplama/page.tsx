import Link from "next/link";
import { ArrowLeft, Calculator } from "lucide-react";
import { getSession, requirePageAccess } from "@/lib/auth";
import { getCostSettingsFormDefaults } from "./actions";
import CostSettingsForm from "./CostSettingsForm";
import { COST_ENGINE_FORMULAS } from "@/lib/cost-settings-shared";

export const dynamic = "force-dynamic";

export default async function MaliyetHesaplamaPage() {
  const { session } = await requirePageAccess(["YONETIM", "ADMIN"]);
  const defaults = await getCostSettingsFormDefaults();
  const canEdit = true;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-8 flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-zinc-100 shadow-sm dark:shadow-none">
          <Calculator className="h-7 w-7" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-neutral-900 dark:text-slate-400">
              Modül 30
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              YÖNETİM & SİSTEM
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Maliyet Hesaplama Ayarları
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Teklif formundaki Sanayi Maliyet Motoru parametreleri: kâr marjı, KDV, hurda katsayısı, makine maliyeti ve vade farkı.
          </p>
        </div>
      </header>

      {!canEdit && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Bu ekranı görüntüleyebilirsiniz; değişiklik yapmak için sistem yöneticisi veya yönetim rolü gerekir.
        </div>
      )}

      <div className="mb-6 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-200">
        <p className="font-semibold">Sanayi Maliyet Motoru — Algoritma Özeti</p>
        <ul className="mt-2 space-y-1 leading-relaxed">
          {COST_ENGINE_FORMULAS.map((line) => (
            <li key={line}>· {line}</li>
          ))}
        </ul>
      </div>

      {canEdit ? (
        <CostSettingsForm defaults={defaults} canEdit />
      ) : (
        <CostSettingsForm defaults={defaults} canEdit={false} />
      )}
    </div>
  );
}
