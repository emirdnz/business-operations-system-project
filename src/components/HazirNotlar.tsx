"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { getNoteTagSuggestions } from "@/lib/note-tag-actions";

export default function HazirNotlar({
  value,
  onChange,
  maxLength = 500,
}: {
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
}) {
  const [oneriler, setOneriler] = useState<string[]>([]);

  useEffect(() => {
    let canli = true;
    getNoteTagSuggestions()
      .then((s) => canli && setOneriler(s))
      .catch(() => canli && setOneriler([]));
    return () => {
      canli = false;
    };
  }, []);

  const not = value.toLocaleLowerCase("tr-TR");
  const ekle = (cumle: string) => (value.trim() ? `${value.trimEnd()}\n${cumle}` : cumle);
  const kalan = oneriler.filter((o) => !not.includes(o.toLocaleLowerCase("tr-TR")) && ekle(o).length <= maxLength).slice(0, 12);
  if (kalan.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">Hazır:</span>
      {kalan.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(ekle(o))}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-xs text-slate-600 transition-colors hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-zinc-600 dark:text-zinc-300 dark:hover:border-sky-500/50 dark:hover:bg-sky-500/10 dark:hover:text-sky-200"
        >
          <Plus className="h-3 w-3" />
          {o}
        </button>
      ))}
    </div>
  );
}
