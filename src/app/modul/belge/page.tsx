import Link from "next/link";
import { ArrowLeft, FolderOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { Badge } from "@/components/Badge";
import { docType } from "@/lib/constants";
import NewDocumentForm from "./NewDocumentForm";
import { buildCariPartyList } from "@/lib/quote-party";
import ApproveToggle from "./ApproveToggle";
import { ERP_HEADING, ERP_MUTED, ERP_PAGE, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(d);
}

export default async function BelgePage() {
  const session = await getSession();
  const scope = demoFilter(session);
  const docWhere = {
    OR: [
      { customer: { isDemo: scope.isDemo } },
      { order: { isDemo: scope.isDemo } },
    ],
  };
  const [documents, customers, orders] = await Promise.all([
    prisma.document.findMany({
      where: docWhere,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { companyName: true } },
        order: { select: { orderNo: true } },
      },
    }),
    prisma.customer.findMany({ where: { isDemo: scope.isDemo, deletedAt: null }, orderBy: { companyName: "asc" }, select: { id: true, code: true, companyName: true } }),
    prisma.order.findMany({ where: { isDemo: scope.isDemo }, orderBy: { createdAt: "desc" }, select: { id: true, orderNo: true } }),
  ]);

  const approved = documents.filter((d) => d.approved).length;
  const cariParties = buildCariPartyList(customers, []);
  const orderOpts = orders.map((o) => ({ id: o.id, label: o.orderNo }));

  return (
    <div className={ERP_PAGE}>
      <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600 dark:text-[var(--color-text-muted)] dark:hover:text-sky-400">
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-zinc-100">
            <FolderOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Belge & Teknik Çizim</h1>
            <p className={`text-sm ${ERP_MUTED}`}>{documents.length} belge · {approved} onaylı · versiyon takibi</p>
          </div>
        </div>
        <NewDocumentForm parties={cariParties} orders={orderOpts} />
      </header>

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Belge</th>
              <th>Tip</th>
              <th>Versiyon</th>
              <th>İlişki</th>
              <th>Tarih</th>
              <th>Onay</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((d) => {
              const t = docType(d.type);
              return (
                <tr key={d.id}>
                  <td>
                    <p className={`font-medium ${ERP_HEADING}`}>{d.name}</p>
                    {d.filePath && <p className={`truncate text-xs ${ERP_MUTED}`}>{d.filePath}</p>}
                  </td>
                  <td><Badge className={t.badge}>{t.label}</Badge></td>
                  <td className={ERP_MUTED}>v{d.version}</td>
                  <td className={`text-xs ${ERP_MUTED}`}>
                    {d.customer?.companyName ?? ""}
                    {d.order ? ` · ${d.order.orderNo}` : ""}
                    {!d.customer && !d.order && "—"}
                  </td>
                  <td className={ERP_MUTED}>{fmtDate(d.createdAt)}</td>
                  <td><ApproveToggle id={d.id} approved={d.approved} /></td>
                </tr>
              );
            })}
            {documents.length === 0 && (
              <tr><td colSpan={6} className="!py-12 text-center text-[var(--color-text-muted)]">Henüz belge yok.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
