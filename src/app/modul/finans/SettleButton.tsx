"use client";

import { useTransition } from "react";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { toggleSettled } from "./actions";

export default function SettleButton({
  id,
  settled,
  label,
}: {
  id: string;
  settled: boolean;
  label: string;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleSettled(id);
          if (res?.ok) {
            showToast(res.settled ? `${label} işaretlendi` : "Açık olarak işaretlendi", "success");
            if (res.muhasebeUyarisi) showToast(`Muhasebe fişi kesilemedi: ${res.muhasebeUyarisi}`, "error");
          } else showToast(res?.error ?? "İşlem başarısız", "error");
        })
      }
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition disabled:opacity-50 ${
        settled
          ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/30"
          : "bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-[var(--color-input)]"
      }`}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : settled ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
      {settled ? label : "Açık"}
    </button>
  );
}
