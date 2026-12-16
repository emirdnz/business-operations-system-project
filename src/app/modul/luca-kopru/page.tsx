import Link from "next/link";
import { ArrowLeft, FileSpreadsheet, Download, FileDown, AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { Badge } from "@/components/Badge";
import { EXPORT_TYPES } from "@/lib/luca-schema";
import ImportForm from "./ImportForm";
import MizanImportForm from "./MizanImportForm";
import InvoiceImportPanel from "./InvoiceImportPanel";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_CARD_PAD, ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(d);
}

export default async function LucaPage() {
  const { scope: shared } = await requirePageAccess(["YONETIM", "ADMIN", "MUHASEBE"]);
  const [logs, invoiceImportLogs, pendingInvoices, customers, suppliers] = await Promise.all([
    prisma.excelSyncLog.findMany({
      where: shared,
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.invoiceImportLog.findMany({
      orderBy: { importDate: "desc" },
      take: 15,
    }),
    prisma.invoice.findMany({
      where: { isDemo: shared.isDemo, status: { not: "IPTAL" }, lucaSynced: false },
      orderBy: { issueDate: "asc" },
      include: {
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
      },
    }),
    prisma.customer.findMany({
      where: { isDemo: shared.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: { id: true, code: true, companyName: true, taxNumber: true },
    }),
    prisma.supplier.findMany({
      where: { isDemo: shared.isDemo, deletedAt: null },
      orderBy: { companyName: "asc" },
      select: { id: true, code: true, companyName: true, taxNumber: true },
    }),
  ]);

  const exportEntries = Object.entries(EXPORT_TYPES);
  const customerOpts = customers.map((c) => ({
    id: c.id,
    label: `${c.code} — ${c.companyName}`,
    taxNumber: c.taxNumber,
  }));
  const supplierOpts = suppliers.map((s) => ({
    id: s.id,
    label: `${s.code} — ${s.companyName}`,
    taxNumber: s.taxNumber,
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/" className={`mb-6 inline-flex items-center gap-1.5 text-sm transition hover:text-sky-600 dark:hover:text-sky-400 ${ERP_MUTED}`}>
        <ArrowLeft className="h-4 w-4" />
        Genel Bakış
      </Link>

      <header className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-sky-700 text-zinc-100">
          <FileSpreadsheet className="h-6 w-6" />
        </div>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${ERP_HEADING}`}>Luca / İşNet Köprüsü</h1>
          <p className={`text-sm ${ERP_MUTED}`}>Fatura içeri aktarım · cari/stok Excel · yönetim muhasebesi</p>
        </div>
      </header>

      <div className="mb-8 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-400">
        Resmi e-Fatura <strong>İşNet / Luca</strong>&apos;da kesilir. Bu ekran kesilen faturaları Excel ile
        içeri alıp vade/tahsilat ve kâr takibi için ERP&apos;ye işler. İrsaliye kesimi sistem içinden devam eder.
      </div>

      <h2 className={`mb-3 text-lg font-semibold ${ERP_HEADING}`}>Fatura İçe Aktar (İşNet / Luca Excel)</h2>
      <div className={`mb-8 ${ERP_CARD_PAD}`}>
        <InvoiceImportPanel customers={customerOpts} suppliers={supplierOpts} />
      </div>

      {invoiceImportLogs.length > 0 && (
        <div className="mb-8">
          <h3 className={`mb-2 text-sm font-semibold ${ERP_HEADING}`}>Fatura aktarım logları</h3>
          <div className={ERP_TABLE_WRAP}>
            <table className={ERP_TABLE}>
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Kaynak</th>
                  <th>Kullanıcı</th>
                  <th>Başarılı</th>
                  <th>Hata/Orphan</th>
                </tr>
              </thead>
              <tbody>
                {invoiceImportLogs.map((l) => (
                  <tr key={l.id}>
                    <td className={ERP_MUTED}>{fmtDate(l.importDate)}</td>
                    <td>{l.source}</td>
                    <td>{l.importedBy}</td>
                    <td className="text-emerald-600">{l.successCount}</td>
                    <td className="text-rose-600">{l.errorCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <h2 className={`mb-3 text-lg font-semibold ${ERP_HEADING}`}>Dışa Aktar (Sistem → Excel)</h2>

      {pendingInvoices.length > 0 && (
        <div className="mb-6 overflow-hidden rounded-2xl border-2 border-amber-300 bg-amber-50 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10 dark:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-amber-200 bg-amber-100/80 px-5 py-4 gap-4 dark:border-amber-500/20 dark:bg-amber-500/10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-200 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-amber-900 text-lg dark:text-amber-400">Aktarılmayı Bekleyen Faturalar Var</h3>
                <p className="text-sm text-amber-700/80 dark:text-amber-400/80">Sistemde kesilmiş ancak henüz Luca&apos;ya aktarılmamış faturalar bulunuyor.</p>
              </div>
            </div>
            <a
              href="/api/luca/export?type=invoices&onlyNew=1"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 hover:shadow"
            >
              <Download className="h-4 w-4" />
              Sadece Aktarılmayanları İndir ({pendingInvoices.length})
            </a>
          </div>
        </div>
      )}

      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {exportEntries.map(([key, def]) => (
          <div key={key} className={`${ERP_CARD_PAD} !rounded-xl !p-4`}>
            <p className={`font-medium ${ERP_HEADING}`}>{def.label}</p>
            <p className={`mb-3 text-xs ${ERP_MUTED}`}>{def.columns.length} kolon</p>
            <div className="flex flex-col gap-2">
              <a href={`/api/luca/export?type=${key}`} className={`${ERP_BTN_PRIMARY} justify-center gap-2 px-3 py-1.5 text-sm`}>
                <Download className="h-4 w-4" />
                Tüm Veriyi İndir
              </a>
              <a href={`/api/luca/export?type=${key}&template=1`} className={`${ERP_BTN_SECONDARY} justify-center gap-2 px-3 py-1.5 text-xs`}>
                <FileDown className="h-3.5 w-3.5" />
                Boş Şablon
              </a>
            </div>
          </div>
        ))}
      </div>

      <h2 className={`mb-3 text-lg font-semibold ${ERP_HEADING}`}>Cari / Stok İçe Aktar</h2>
      <div className={`mb-8 ${ERP_CARD_PAD}`}>
        <ImportForm />
      </div>

      <h2 className={`mb-3 text-lg font-semibold ${ERP_HEADING}`}>Açılış Bakiyeleri (Mizandan)</h2>
      <div className={`mb-8 ${ERP_CARD_PAD}`}>
        <MizanImportForm />
      </div>

      <h2 className={`mb-3 text-lg font-semibold ${ERP_HEADING}`}>Senkronizasyon Geçmişi (Cari/Stok)</h2>
      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Yön</th>
              <th>Modül</th>
              <th>Dosya</th>
              <th>Sonuç</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className={ERP_MUTED}>{fmtDate(l.createdAt)}</td>
                <td>
                  <Badge className={l.direction === "IMPORT" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" : "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-400"}>
                    {l.direction === "IMPORT" ? "İçe" : "Dışa"}
                  </Badge>
                </td>
                <td>{l.module}</td>
                <td className={`text-xs ${ERP_MUTED}`}>{l.fileName ?? "—"}</td>
                <td className={ERP_MUTED}>{l.message ?? "—"}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr><td colSpan={5} className="!py-10 text-center text-[var(--color-text-muted)]">Henüz kayıt yok.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
