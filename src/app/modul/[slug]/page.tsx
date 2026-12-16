import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Construction } from "lucide-react";
import { getModuleBySlug } from "@/lib/modules";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter, sharedScope } from "@/lib/demo-scope";

export const dynamic = "force-dynamic";

type DataPreview = { label: string; count: number } | null;

async function getPreview(slug: string, isDemo: boolean, shared: ReturnType<typeof sharedScope>): Promise<DataPreview> {
  const soft = { isDemo, deletedAt: null as Date | null };
  switch (slug) {
    case "siparis":
      return { label: "kayıtlı sipariş", count: await prisma.order.count({ where: soft }) };
    case "crm":
      return { label: "müşteri kaydı", count: await prisma.customer.count({ where: soft }) };
    case "stok":
      return { label: "stok kalemi", count: await prisma.material.count({ where: { ...shared, deletedAt: null } }) };
    case "makine-bakim":
      return { label: "makine", count: await prisma.machine.count({ where: shared }) };
    case "personel":
      return { label: "personel", count: await prisma.employee.count({ where: shared }) };
    case "teklif":
      return { label: "teklif", count: await prisma.quote.count({ where: soft }) };
    default:
      return null;
  }
}

export default async function ModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "canli-izleme-tezgahlar") redirect("/modul/canli-izleme/tezgahlar");
  const mod = getModuleBySlug(slug);
  if (!mod) notFound();

  const session = await getSession();
  const scope = demoFilter(session);
  const shared = sharedScope(session);
  const preview = await getPreview(slug, scope.isDemo, shared);
  const Icon = mod.icon;

  return (
    <div className="mx-auto max-w-4xl px-8 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 text-zinc-100">
          <Icon className="h-7 w-7" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
              Modül {mod.no}
            </span>
            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-600">
              {mod.phase}
            </span>
            <span className="text-xs text-slate-400">{mod.group}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            {mod.title}
          </h1>
          <p className="mt-1 max-w-2xl text-slate-500">{mod.description}</p>
        </div>
      </header>

      {preview && (
        <div className="mt-8 erp-card rounded-2xl p-6">
          <p className="text-sm text-slate-500">Veritabanı durumu</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {preview.count}{" "}
            <span className="text-base font-normal text-slate-400">
              {preview.label}
            </span>
          </p>
        </div>
      )}

      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6">
        <Construction className="h-6 w-6 shrink-0 text-amber-500" />
        <div>
          <p className="font-medium text-slate-800">
            Bu modül {mod.phase} kapsamında geliştirilecek
          </p>
          <p className="text-sm text-slate-500">
            Domain şeması ve menü hazır. Arayüz ve iş mantığı bu modül için
            sırası geldiğinde eklenecek.
          </p>
        </div>
      </div>
    </div>
  );
}
