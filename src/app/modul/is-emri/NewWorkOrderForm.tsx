"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { createWorkOrder } from "./actions";
import Modal from "@/components/Modal";
import { useFormDraft } from "@/hooks/useFormDraft";
import { draftBody } from "@/lib/form-draft-kinds";
import { FormDraftBanner, FormDraftHint } from "@/components/FormDraftBanner";

type OrderOption = { id: string; orderNo: string; customer: string };
type SelectOpt = { id: string; label: string };

const EMPTY = { orderId: "", machineId: "", operator: "", notes: "" };

export default function NewWorkOrderForm({
  orders,
  machines,
  employees
}: {
  orders: OrderOption[];
  machines: SelectOpt[];
  employees: SelectOpt[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [v, setV] = useState(EMPTY);
  const set = (k: keyof typeof EMPTY, val: string) => setV((p) => ({ ...p, [k]: val }));

  const draft = useFormDraft({
    kind: "isEmri",
    open,
    setOpen,
    body: draftBody(orders.find((o) => o.id === v.orderId)?.orderNo ?? "", v, EMPTY),
    onRestore: (d) => setV({ ...EMPTY, ...(d.values as typeof EMPTY) }),
  });

  const closeForm = () => {
    draft.close();
    setOpen(false);
    setV(EMPTY);
    setError(null);
  };

  const discardDraft = async () => {
    if (await draft.discard()) {
      setOpen(false);
      setV(EMPTY);
    }
  };

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createWorkOrder(formData);
      if (res?.ok) {
        draft.clear();
        setOpen(false);
        setV(EMPTY);
      } else setError(res?.error ?? "Bir hata oluştu.");
    });
  }

  return (
    <>
      <button
        onClick={() => {
          setV(EMPTY);
          draft.startNew();
          setOpen(true);
        }}
        disabled={orders.length === 0}
        className="erp-btn-primary disabled:opacity-50"
        title={orders.length === 0 ? "Önce sipariş oluşturun" : ""}
      >
        <Plus className="h-4 w-4" />
        Yeni İş Emri
      </button>

      <Modal isOpen={open} onClose={closeForm} title="Yeni İş Emri">
        {(() => {
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";
          return (
            <form action={handleSubmit} className="grid grid-cols-1 gap-3">
        <FormDraftBanner kind="isEmri" info={draft.info} onDiscard={() => void discardDraft()} />
        <label className="text-xs font-medium text-slate-500">
          Sipariş *
          <select name="orderId" required value={v.orderId} onChange={(e) => set("orderId", e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="" disabled>Sipariş seçin...</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>{o.orderNo} — {o.customer}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Makine (CNC) *
          <select name="machineId" required value={v.machineId} onChange={(e) => set("machineId", e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="" disabled>Makine seçin...</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Operatör *
          <select name="operator" required value={v.operator} onChange={(e) => set("operator", e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="" disabled>Operatör seçin...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Not
          <input name="notes" maxLength={500} value={v.notes} onChange={(e) => set("notes", e.target.value)} className={`mt-1 ${inputCls}`} />
        </label>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}
        <div className="flex items-center justify-end gap-2">
          <FormDraftHint warn={draft.warn} />
          <button type="button" onClick={closeForm} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">Vazgeç</button>
          <button type="submit" disabled={pending} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-sky-700 disabled:opacity-60">
            {pending ? "Oluşturuluyor..." : "İş Emri Oluştur"}
          </button>
        </div>
            </form>
          );
        })()}
      </Modal>
    </>
  );
}
