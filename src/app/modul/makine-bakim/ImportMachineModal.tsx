"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, Download, Square } from "lucide-react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { importMachinesFromFixtures } from "./actions";

type FixtureOpt = {
  id: string;
  code: string;
  name: string;
  brandModel: string | null;
};

export default function ImportMachineModal({ fixtures }: { fixtures: FixtureOpt[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  const ac = () => {
    setSelected(new Set(fixtures.map((f) => f.id)));
    setIsOpen(true);
  };
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const aktar = () =>
    startTransition(async () => {
      const res = await importMachinesFromFixtures([...selected]).catch(() => null);
      if (!res?.ok) {
        showToast(res?.error ?? "Makineler parka alınamadı.", "error");
        return;
      }
      showToast(`${res.count} makine parka alındı.`, "success");
      setIsOpen(false);
      router.refresh();
    });

  return (
    <>
      <button
        type="button"
        onClick={ac}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
      >
        <Download className="h-4 w-4" />
        Demirbaştan Al ({fixtures.length})
      </button>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Demirbaştaki Makineleri Parka Al" maxWidth="max-w-lg">
        <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
          Bu makineler demirbaşta kayıtlı ama Makine Parkı&apos;nda yok; üretimde seçilemiyor.
        </p>
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {fixtures.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={selected.has(f.id)}
              onClick={() => toggle(f.id)}
              className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left text-sm transition ${
                selected.has(f.id)
                  ? "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              {selected.has(f.id) ? <CheckSquare className="h-5 w-5 shrink-0 text-sky-500" /> : <Square className="h-5 w-5 shrink-0 text-slate-400" />}
              <span className="min-w-0">
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block truncate text-xs opacity-70">
                  {f.code}
                  {f.brandModel ? ` · ${f.brandModel}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Vazgeç
          </button>
          <button type="button" onClick={aktar} disabled={pending || selected.size === 0} className="erp-btn-primary disabled:opacity-60">
            {pending ? "Alınıyor..." : `Parka Al (${selected.size})`}
          </button>
        </div>
      </Modal>
    </>
  );
}
