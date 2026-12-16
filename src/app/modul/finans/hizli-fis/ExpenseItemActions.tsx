"use client";

import { useTransition } from "react";
import { CheckCircle2, XCircle, Trash2, Wallet, Undo2 } from "lucide-react";
import { approveExpense, rejectExpense, deleteQuickExpense, payReimbursement, revertExpense } from "./actions";
import { useConfirm } from "@/components/ConfirmProvider";
import NewExpenseForm from "./NewExpenseForm";

export default function ExpenseItemActions({
  expense,
  categories,
  employees,
  isManager,
  isPending,
  isApproved,
  isReimbursementPending,
}: {
  expense: any;
  categories: any[];
  employees: any[];
  isManager: boolean;
  isPending: boolean;
  isApproved?: boolean;
  isReimbursementPending?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();

  const handleApprove = async () => {
    const isConfirmed = await confirm({
      title: "Fişi Onayla",
      message: "Bu fişi onaylamak istediğinize emin misiniz? (Kasa/Banka çıkışı otomatik yapılacaktır)",
      confirmLabel: "Tamam",
      cancelLabel: "İptal",
      tone: "info",
    });
    if (!isConfirmed) return;

    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", expenseId);
      await approveExpense(fd);
    });
  };

  const handleReject = () => {
    const reason = window.prompt("Red nedeni giriniz:");
    if (!reason) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", expenseId);
      fd.append("rejectionReason", reason);
      await rejectExpense(fd);
    });
  };

  const handleDelete = async () => {
    const isConfirmed = await confirm({
      title: "Silmeyi Onayla",
      message: "Bu fişi silmek istediğinize emin misiniz?",
      confirmLabel: "Sil",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });
    if (!isConfirmed) return;

    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", expenseId);
      await deleteQuickExpense(fd);
    });
  };

  const handlePayReimbursement = async () => {
    const isConfirmed = await confirm({
      title: "Personel İadesi",
      message: "Personel iade ödemesini gerçekleştirmek istediğinize emin misiniz? Şirket kasasından çıkış yapılacaktır.",
      confirmLabel: "Öde",
      cancelLabel: "İptal",
      tone: "warning",
    });
    if (!isConfirmed) return;

    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", expense.id);
      await payReimbursement(fd);
    });
  };

  const handleRevert = async () => {
    const isConfirmed = await confirm({
      title: "Onayı Geri Al",
      message: "Bu fişin onayını iptal etmek istediğinize emin misiniz? Bu işlem varsa kasa/banka çıkışlarını da iptal edip fişi tekrar bekleme statüsüne alacaktır.",
      confirmLabel: "Geri Al",
      cancelLabel: "Vazgeç",
      tone: "warning",
    });
    if (!isConfirmed) return;

    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", expense.id);
      await revertExpense(fd);
    });
  };

  const expenseId = expense.id;

  return (
    <div className="flex gap-2">
      {isManager && isPending && (
        <>
          <button
            type="button"
            onClick={handleApprove}
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 transition hover:bg-emerald-100 dark:hover:bg-emerald-500/20 disabled:opacity-50"
            title="Onayla"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Onayla
          </button>
          <button
            type="button"
            onClick={handleReject}
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 transition hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-50"
            title="Reddet"
          >
            <XCircle className="h-3.5 w-3.5" />
            Reddet
          </button>
        </>
      )}

      {isManager && isApproved && isReimbursementPending && (
        <button
          type="button"
          onClick={handlePayReimbursement}
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-[#1e1e2d] border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 transition hover:bg-emerald-100 dark:hover:bg-emerald-800 disabled:opacity-50"
          title="Personele Öde"
        >
          <Wallet className="h-3.5 w-3.5" />
          Personele Öde
        </button>
      )}

      {isManager && isApproved && (
        <button
          type="button"
          onClick={handleRevert}
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 transition hover:bg-amber-100 dark:hover:bg-amber-500/20 disabled:opacity-50"
          title="Onayı Geri Al"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Geri Al
        </button>
      )}

      {expense.status !== "ONAYLANDI" && (
        <>
          <NewExpenseForm 
            categories={categories} 
            employees={employees} 
            expenseToEdit={expense} 
          />
          
          <button
            type="button"
            onClick={handleDelete}
            disabled={pending}
            className="rounded-xl p-2 text-slate-400 dark:text-zinc-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400 transition disabled:opacity-50"
            title="Fişi Sil"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  );
}
