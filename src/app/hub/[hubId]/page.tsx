import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth";
import {
  getHubById,
  getHubModules,
  getDefaultHubPath,
  type HubId,
} from "@/lib/navigation";

export const dynamic = "force-dynamic";

const VALID_HUBS = new Set([
  "satis",
  "uretim",
  "canli-izleme",
  "lojistik",
  "stok",
  "finans",
  "varlik",
  "ik",
  "raporlar",
  "sistem",
]);

export default async function HubPage({
  params,
  searchParams,
}: {
  params: Promise<{ hubId: string }>;
  searchParams: Promise<{ go?: string }>;
}) {
  const { hubId } = await params;
  const { go } = await searchParams;

  if (!VALID_HUBS.has(hubId)) notFound();

  const session = await getSession();
  if (!session) redirect("/giris");

  const hub = getHubById(hubId as HubId);
  if (!hub) notFound();

  const modules = getHubModules(hub.id, session.role);
  if (modules.length === 0) notFound();

  if (go === "1" && modules.length === 1) {
    redirect(modules[0].path);
  }

  const Icon = hub.icon;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <header className="mb-8">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              İş Alanı
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
              {hub.title}
            </h1>
          </div>
        </div>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-[var(--color-text-muted)]">
          {hub.description}
        </p>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        {modules.map((m) => (
          <Link
            key={m.slug}
            href={m.path}
            className="erp-btn-secondary px-3 py-1.5 text-xs"
          >
            {m.title}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {modules.map((m) => (
          <Link
            key={m.slug}
            href={m.path}
            className="erp-card erp-card-interactive group rounded-xl p-5"
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <h2 className="font-semibold text-slate-900 group-hover:text-sky-700 dark:text-[var(--color-heading)] dark:group-hover:text-sky-300">
                {m.title}
              </h2>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[var(--color-text-muted)]">
              {m.description}
            </p>
          </Link>
        ))}
      </div>

      {modules.length > 0 && (
        <div className="mt-8">
          <Link
            href={getDefaultHubPath(hub.id, session.role)}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-sky-700"
          >
            {hub.shortTitle} alanına git
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
