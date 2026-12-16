import Link from "next/link";
import {
  ArrowLeft, Receipt, CheckCircle2, XCircle, Clock, AlertCircle,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { ensureExpenseCategories } from "@/lib/expense-categories";
import { Badge } from "@/components/Badge";
import {
  expenseStatus,
  expensePaymentMethod,
  expenseReceiptType,
} from "@/lib/constants";
import NewExpenseForm from "./NewExpenseForm";
import ExpenseItemActions from "./ExpenseItemActions";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(d);
}

function fmtTRY(n: number | string | bigint | { toFixed: (d: number) => string }) {
  const num = typeof n === "bigint" ? Number(n) : typeof n === "object" ? parseFloat(n.toFixed(2)) : Number(n);
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
  }).format(num);
}

export default async function HizliFisPage() {
  const { session, scope } = await requirePageAccess(["YONETIM", "ADMIN", "MUHASEBE", "OPERATOR", "URETIM_SEFI"]);
  const isManager = ["ADMIN", "YONETIM", "MUHASEBE"].includes(session.role ?? "");

  await ensureExpenseCategories();

  const [categories, employees, expenses] = await Promise.all([
    prisma.expenseCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, code: true, name: true, taxDeductible: true },
    }),
    prisma.employee.findMany({
      where: { isDemo: scope.isDemo },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, code: true },
    }),
    prisma.quickExpense.findMany({
      where: { isDemo: scope.isDemo },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        category: { select: { name: true, code: true } },
        paidByEmployee: { select: { fullName: true } },
      },
    }),
  ]);

  const serializedExpenses = expenses.map((e: any) => ({
    ...e,
    subTotal: Number(e.subTotal),
    taxAmount: Number(e.taxAmount),
    amount: Number(e.amount),
  }));

  const pendingTotal = serializedExpenses
    .filter((e: any) => e.status === "ONAY_BEKLIYOR")
    .reduce((s: any, e: any) => s + Number(e.amount), 0);
  const approvedTotal = serializedExpenses
    .filter((e: any) => e.status === "ONAYLANDI")
    .reduce((s: any, e: any) => s + Number(e.amount), 0);
  const pendingCount = serializedExpenses.filter((e: any) => e.status === "ONAY_BEKLIYOR").length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">
      <Link
        href="/modul/finans"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-amber-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Finans
      </Link>

      <header className="mb-8 flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-inner">
            <Receipt className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
              Hızlı Fiş / Masraf Girişi
            </h1>
            <p className="text-sm text-slate-500">
              Cari açmadan tek seferlik gider kaydı
            </p>
          </div>
        </div>
        <NewExpenseForm categories={categories} employees={employees} />
      </header>

      <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="erp-card rounded-2xl p-5">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white">
            <Clock className="h-5 w-5" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)]">
            {fmtTRY(pendingTotal)}
          </p>
          <p className="text-sm text-slate-500">Onay Bekleyen ({pendingCount} fiş)</p>
        </div>
        <div className="erp-card rounded-2xl p-5">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)]">
            {fmtTRY(approvedTotal)}
          </p>
          <p className="text-sm text-slate-500">Bu dönem onaylanan</p>
        </div>
        <div className="erp-card rounded-2xl p-5">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
            <AlertCircle className="h-5 w-5" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-[var(--color-heading)]">
            {expenses.length}
          </p>
          <p className="text-sm text-slate-500">Toplam kayıt (son 50)</p>
        </div>
      </section>

      <div>
        <h2 className="mb-4 text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">
          Fiş Listesi
        </h2>

        {serializedExpenses.length === 0 ? (
          <div className="erp-card rounded-2xl flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
            <Receipt className="h-12 w-12 opacity-30" />
            <p className="text-sm">Henüz fiş kaydı yok. İlk fişi girmek için "Hızlı Fiş Gir" butonunu kullanın.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {serializedExpenses.map((expense: any) => {
              const st = expenseStatus(expense.status);
              const pm = expensePaymentMethod(expense.paymentMethod);
              const rt = expenseReceiptType(expense.receiptType);
              const isPending = expense.status === "ONAY_BEKLIYOR";

              return (
                <div
                  key={expense.id}
                  className={`erp-card rounded-2xl p-4 transition
                    ${isPending ? "border-l-4 border-l-amber-400" : ""}
                  `}
                >
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex-shrink-0 rounded-xl border border-slate-100 dark:border-zinc-700 bg-slate-50 dark:bg-[#27272a] p-2">
                        <Receipt className="h-5 w-5 text-amber-500" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-mono font-bold text-slate-400 dark:text-zinc-500">{expense.expenseNo}</span>
                          <Badge className={st?.badge}>{st?.label}</Badge>
                          <Badge className={pm?.badge}>{pm?.label}</Badge>
                          {expense.isOfficialDocument && (
                            <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">KDV İnd.</Badge>
                          )}
                        </div>
                        <p className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                          {expense.vendorName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                          {expense.category?.name} · {expense.description}
                        </p>
                        <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-slate-400 dark:text-zinc-500">
                          <span>{fmtDate(expense.date)}</span>
                          {expense.paidByEmployee && (
                            <span>Ödeyen: <span className="font-medium text-slate-600 dark:text-zinc-300">{expense.paidByEmployee.fullName}</span></span>
                          )}
                          {expense.isFromAdvance && (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">İade Bekliyor</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <div className="text-right">
                        <p className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">
                          {fmtTRY(Number(expense.amount))}
                        </p>
                        {Number(expense.taxAmount) > 0 && (
                          <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                            KDV: {fmtTRY(Number(expense.taxAmount))} · Matrah: {fmtTRY(Number(expense.subTotal))}
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <ExpenseItemActions 
                          expense={expense}
                          categories={categories}
                          employees={employees}
                          isManager={isManager} 
                          isPending={isPending}
                          isApproved={expense.status === "ONAYLANDI"}
                          isReimbursementPending={expense.reimbursementStatus === "BEKLIYOR"}
                        />

                        {expense.status === "ONAYLANDI" && expense.approvedBy && (
                          <span className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 px-3 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            ✓ {expense.approvedBy}
                          </span>
                        )}
                        {expense.status === "REDDEDILDI" && (
                          <span className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20 px-3 py-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-400">
                            ✕ {expense.rejectionReason ?? "Reddedildi"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
