import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { invoiceType, invoicePaymentStatus } from "@/lib/constants";
import { faturaTipEtiketi, musteriTarafi, odemeYonu } from "@/lib/fatura-yonu";
import { fmtMoney, moneyNum } from "@/lib/money";
import { Badge } from "@/components/Badge";
import InvoiceItems from "./InvoiceItems";
import InvoicePayments from "./InvoicePayments";
import InvoiceStatusSelect from "../InvoiceStatusSelect";
import InvoiceAttachment from "./InvoiceAttachment";
import InvoiceOrderLinker from "./InvoiceOrderLinker";
import InvoiceRate from "./InvoiceRate";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(d);
}

export default async function FaturaDetayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session } = await requirePageAccess(["ADMIN", "YONETIM", "MUHASEBE"]);
  const { id } = await params;
  const scope = demoFilter(session);

  const inv = await prisma.invoice.findFirst({
    where: { id, isDemo: scope.isDemo, deletedAt: null },
    include: {
      customer: true,
      supplier: true,
      order: { select: { id: true, orderNo: true } },
      muhasebeFisi: { select: { id: true } },
      items: { orderBy: { id: "asc" } },
      payments: {
        where: { deletedAt: null },
        orderBy: { date: "desc" },
        include: {
          bankAccount: { select: { bankName: true, branchName: true } },
        },
      },
      deliveryNotes: {
        where: { deletedAt: null },
        include: {
          order: { select: { orderNo: true } },
          items: true,
        },
        orderBy: { deliveredAt: "asc" },
      },
    },
  });

  if (!inv) return notFound();

  const [bankAccounts, orders] = await Promise.all([
    prisma.companyBankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, bankName: true, branchName: true, currency: true },
    }),
    prisma.order.findMany({
      where: {
        isDemo: scope.isDemo,
        deletedAt: null,
        status: { notIn: ["IPTAL"] },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        orderNo: true,
        customer: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
      },
    }),
  ]);

  const isSales = musteriTarafi(inv);
  const party = isSales ? inv.customer : inv.supplier;
  const typ = { ...invoiceType(inv.type), label: faturaTipEtiketi(inv) };
  const tahsilat = odemeYonu(inv) === "GELIR";
  const totalPaid = inv.payments.reduce((acc, p) => acc + Number(p.amount), 0);
  const balance = Number(inv.totalAmount) - totalPaid;

  const orderOpts = orders.map((o) => ({
    id: o.id,
    label: `${o.orderNo} — ${o.customer?.companyName ?? o.supplier?.companyName ?? "—"}`,
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <Link href="/modul/fatura" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-emerald-600">
        <ArrowLeft className="h-4 w-4" />
        Faturalara Dön
      </Link>

      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
              {inv.invoiceNo}
            </h1>
            <Badge className={typ.badge}>{typ.label}</Badge>
            {inv.isImported && (
              <Badge className="bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">İçe aktarım</Badge>
            )}
            {inv.lucaSynced && (
              <Badge className="bg-blue-100 text-blue-700">Luca&apos;ya Aktarıldı</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {party?.companyName ?? "Bilinmeyen Cari"} — {party?.code}
            {inv.gibInvoiceNo ? ` · GİB ${inv.gibInvoiceNo}` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Belge:</span>
            <InvoiceStatusSelect id={inv.id} value={inv.status} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Ödeme:</span>
            <Badge className={invoicePaymentStatus(inv.paymentStatus).badge}>
              {invoicePaymentStatus(inv.paymentStatus).label}
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <InvoiceItems
            invoiceId={inv.id}
            currency={inv.currency}
            editable={inv.status === "TASLAK"}
            items={inv.items.map((it) => ({ ...it, unitPrice: Number(it.unitPrice), amount: Number(it.amount) }))}
          />
          {inv.deliveryNotes.length > 0 && (
            <div className="erp-card rounded-xl p-5">
              <h3 className="mb-4 font-semibold text-slate-800 dark:text-[var(--color-heading)]">
                Bağlı İrsaliyeler
              </h3>
              <div className="space-y-3">
                {inv.deliveryNotes.map((dn) => (
                  <div
                    key={dn.id}
                    className="flex flex-col gap-1 rounded-lg border border-slate-100 p-3 text-sm dark:border-[var(--color-panel-border)] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-mono font-medium text-sky-600 dark:text-sky-400">{dn.deliveryNo}</p>
                      <p className="text-xs text-slate-500">
                        Sipariş {dn.order.orderNo} · {fmtDate(dn.deliveredAt)}
                      </p>
                    </div>
                    <a
                      href={`/api/teslimat/${dn.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
                    >
                      PDF
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
          <InvoicePayments
            invoiceId={inv.id}
            currency={inv.currency}
            bankAccounts={bankAccounts}
            satis={tahsilat}
            payments={inv.payments.map((p) => ({
              ...p,
              amount: Number(p.amount),
            }))}
          />
        </div>

        <div className="space-y-6">
          <div className="erp-card rounded-xl p-5">
            <h3 className="mb-4 font-semibold text-slate-800 dark:text-[var(--color-heading)]">Fatura Özeti</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Fatura Tarihi:</span>
                <span className="font-medium text-[var(--color-text)]">{fmtDate(inv.issueDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vade Tarihi:</span>
                <span className="font-medium text-[var(--color-text)]">{fmtDate(inv.dueDate)}</span>
              </div>
              {inv.currency !== "TRY" && (
                <InvoiceRate
                  invoiceId={inv.id}
                  currency={inv.currency}
                  rate={inv.exchangeRate ? Number(inv.exchangeRate) : null}
                  locked={!!inv.muhasebeFisi || inv.status === "IPTAL"}
                  satis={isSales}
                />
              )}
              <hr className="my-2 border-slate-100 dark:border-[var(--color-panel-border)]" />
              <div className="flex justify-between">
                <span className="text-slate-500">Ara Toplam:</span>
                <span className="text-[var(--color-text)]">{fmtMoney(moneyNum(inv.subtotal), inv.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">KDV (%{Number(inv.taxRate)}):</span>
                <span className="text-[var(--color-text)]">{fmtMoney(moneyNum(inv.taxAmount), inv.currency)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <span className="text-slate-900 dark:text-[var(--color-heading)]">Genel Toplam:</span>
                <span className="text-slate-900 dark:text-[var(--color-heading)]">{fmtMoney(moneyNum(inv.totalAmount), inv.currency)}</span>
              </div>
              <hr className="my-2 border-slate-100 dark:border-[var(--color-panel-border)]" />
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Ödenen:</span>
                <span>{fmtMoney(totalPaid, inv.currency)}</span>
              </div>
              <div className={`flex justify-between font-bold ${balance <= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                <span>Kalan Bakiye:</span>
                <div className="flex items-center gap-1.5">
                  {balance <= 0 && <CheckCircle2 className="h-4 w-4" />}
                  {fmtMoney(balance > 0 ? balance : 0, inv.currency)}
                </div>
              </div>
            </div>
            {inv.notes && (
              <div className="mt-6 rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-[var(--color-input)] dark:text-slate-400">
                <strong>Notlar:</strong>
                <p className="mt-1 whitespace-pre-wrap">{inv.notes}</p>
              </div>
            )}
          </div>
          <InvoiceOrderLinker
            invoiceId={inv.id}
            currentOrderId={inv.orderId}
            orders={orderOpts}
          />
          <InvoiceAttachment invoiceId={inv.id} attachmentPath={inv.attachment} />
        </div>
      </div>
    </div>
  );
}
