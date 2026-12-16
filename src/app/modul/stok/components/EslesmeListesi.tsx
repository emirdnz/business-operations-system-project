"use client";

import { useState } from "react";
import { Search, Trash2, X } from "lucide-react";
import { eslesmeGorunumu, type EslesmeGorunen } from "@/lib/eslesme-liste";

export default function EslesmeListesi({
  satirlar,
  onSil,
  silmeKapali = false,
  silBasligi = "Sil",
}: {
  satirlar: EslesmeGorunen[];
  onSil: (satir: EslesmeGorunen) => void;
  silmeKapali?: boolean;
  silBasligi?: string;
}) {
  const [ara, setAra] = useState("");
  const [tumu, setTumu] = useState(false);
  const { gorunen, gizli, kutuVar, aramaVar, bulunan } = eslesmeGorunumu(satirlar, ara, tumu);

  return (
    <div className="mb-4">
      {kutuVar && (
        <label className="relative mb-2 flex h-9 items-center">
          <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-[var(--color-text-placeholder)]" />
          <input
            value={ara}
            onChange={(e) => setAra(e.target.value)}
            placeholder="Cari adı veya ürün kodu ara…"
            aria-label="Eşleşmelerde ara"
            className="erp-field h-9 w-full rounded-lg pl-8 pr-8 text-sm outline-none"
          />
          {ara && (
            <button type="button" onClick={() => setAra("")} aria-label="Aramayı temizle" className="absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-text-placeholder)] hover:text-[var(--color-text-primary)]">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      )}

      {aramaVar && bulunan === 0 ? (
        <p className="text-sm text-slate-500 dark:text-zinc-400">Eşleşme bulunamadı.</p>
      ) : (
        <ul className={`space-y-2 ${gorunen.length > 8 ? "max-h-72 overflow-y-auto pr-1" : ""}`}>
          {gorunen.map((cp) => (
            <li key={cp.id} className="flex items-center justify-between gap-2 p-2 text-sm bg-slate-50 dark:bg-zinc-900/50 rounded-lg border border-slate-100 dark:border-white/5">
              <div className="min-w-0 truncate">
                <span
                  className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    cp.tur === "TEDARIKCI"
                      ? "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                      : "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                  }`}
                >
                  {cp.tur === "TEDARIKCI" ? "Tedarikçi" : "Müşteri"}
                </span>
                <span className="font-medium text-slate-700 dark:text-zinc-200">{cp.ad}</span>
                {cp.pasif && (
                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                    Pasif
                  </span>
                )}
                <span className="mx-2 text-slate-400">|</span>
                <span className="text-sky-600 dark:text-sky-400 font-mono">{cp.kod || "—"}</span>
              </div>
              <button
                type="button"
                onClick={() => onSil(cp)}
                disabled={silmeKapali}
                className="shrink-0 p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md transition disabled:opacity-50"
                title={silBasligi}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!aramaVar && (gizli > 0 || tumu) && (
        <button
          type="button"
          onClick={() => setTumu((v) => !v)}
          className="mt-2 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
        >
          {tumu ? "Daha az göster" : `+${gizli} daha göster`}
        </button>
      )}
    </div>
  );
}
