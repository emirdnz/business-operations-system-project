"use client";

import { useTransition } from "react";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { addCalendarException, deleteCalendarException } from "./actions";

type Exception = {
  id: string;
  date: Date | string;
  type: string;
  note: string | null;
  isWorking: boolean;
};

export default function CalendarExceptionsPanel({ exceptions }: { exceptions: Exception[] }) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await addCalendarException(fd);
      if (res.ok) {
        showToast("Takvim istisnası eklendi.", "success");
        form.reset();
      } else {
        showToast(res.error ?? "Hata", "error");
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      await deleteCalendarException(id);
      showToast("İstisna silindi.", "success");
    });
  }

  function fmtDate(d: Date | string) {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(d));
  }

  return (
    <div className="erp-card rounded-2xl p-6">
      <h2 className="mb-1 text-lg font-semibold text-slate-800 dark:text-zinc-100">Tatil & İstisna Günleri</h2>
      <p className="mb-4 text-sm text-slate-500">Resmi tatiller ve istisnai Pazar mesaileri için `CalendarException` kaydı.</p>

      <form onSubmit={submit} className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <input type="date" name="date" required className="erp-field rounded-lg px-3 py-2 text-sm" />
        <select name="type" className="erp-field rounded-lg px-3 py-2 text-sm">
          <option value="TATIL">Resmi Tatil</option>
          <option value="OZEL">Özel Gün</option>
          <option value="MESAI">İstisnai Mesai</option>
        </select>
        <input name="note" placeholder="Açıklama" className="erp-field rounded-lg px-3 py-2 text-sm" />
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-sm whitespace-nowrap">
            <input type="checkbox" name="isWorking" />
            Üretim var
          </label>
          <button type="submit" disabled={pending} className="erp-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Ekle
          </button>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-400">
            <tr>
              <th className="whitespace-nowrap pb-2">Tarih</th>
              <th className="whitespace-nowrap pb-2">Tür</th>
              <th className="whitespace-nowrap pb-2">Not</th>
              <th className="whitespace-nowrap pb-2">Üretim</th>
              <th className="whitespace-nowrap pb-2 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {exceptions.map((ex) => (
              <tr key={ex.id}>
                <td className="whitespace-nowrap py-2">{fmtDate(ex.date)}</td>
                <td className="whitespace-nowrap py-2">{ex.type}</td>
                <td className="whitespace-nowrap py-2 text-slate-500">{ex.note ?? "—"}</td>
                <td className="whitespace-nowrap py-2">{ex.isWorking ? "Açık" : "Kapalı"}</td>
                <td className="whitespace-nowrap py-2 text-right">
                  <button type="button" onClick={() => remove(ex.id)} className="text-rose-500 hover:text-rose-700">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {exceptions.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-400">
                  Tanımlı istisna yok. Resmi tatiller buradan eklenebilir.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
