"use client";

import { useMemo, useState } from "react";
import { Search, Layers, Trash2, X } from "lucide-react";

export type SilinenKayit = {
  id: string;
  model: string;
  modelBaslik: string;
  etiket: string;
  silinmeTarihi: string;
  silenKullaniciId: string | null;
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function SilinenlerTable({
  kayitlar,
  kullaniciAdi,
}: {
  kayitlar: SilinenKayit[];
  kullaniciAdi: Record<string, string>;
}) {
  const [arama, setArama] = useState("");
  const [model, setModel] = useState("ALL");

  const modeller = useMemo(
    () =>
      [...new Map(kayitlar.map((k) => [k.model, k.modelBaslik])).entries()].sort((a, b) =>
        a[1].localeCompare(b[1], "tr"),
      ),
    [kayitlar],
  );

  const gosterilen = useMemo(() => {
    let r = kayitlar;
    if (model !== "ALL") r = r.filter((k) => k.model === model);
    if (arama.trim()) {
      const q = arama.trim().toLocaleLowerCase("tr-TR");
      r = r.filter(
        (k) =>
          k.etiket.toLocaleLowerCase("tr-TR").includes(q) ||
          k.modelBaslik.toLocaleLowerCase("tr-TR").includes(q),
      );
    }
    return r;
  }, [kayitlar, model, arama]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Kayıt adı veya numarası ara…"
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              className="w-full rounded-xl border-slate-200 bg-white py-2 pl-9 pr-9 text-sm dark:border-zinc-800 dark:bg-zinc-900"
            />
            {arama && (
              <button
                type="button"
                onClick={() => setArama("")}
                title="Aramayı temizle"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="relative">
            <Layers className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border-slate-200 bg-white py-2 pl-9 pr-4 text-sm font-medium dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="ALL">Tüm Modüller ({kayitlar.length})</option>
              {modeller.map(([m, baslik]) => (
                <option key={m} value={m}>
                  {baslik} ({kayitlar.filter((k) => k.model === m).length})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="erp-table min-w-[720px]">
            <thead>
              <tr>
                <th>Modül</th>
                <th>Kayıt</th>
                <th>Silinme Tarihi</th>
                <th>Silen</th>
              </tr>
            </thead>
            <tbody>
              {gosterilen.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <Trash2 className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-zinc-700" />
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      {kayitlar.length === 0
                        ? "Silinmiş kayıt yok."
                        : "Bu filtreye uyan kayıt yok."}
                    </p>
                  </td>
                </tr>
              ) : (
                gosterilen.map((k) => (
                  <tr key={`${k.model}-${k.id}`}>
                    <td>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/5 dark:text-zinc-300">
                        {k.modelBaslik}
                      </span>
                    </td>
                    <td className="font-medium text-slate-800 dark:text-zinc-100">
                      {k.etiket}
                      <span className="ml-2 font-mono text-[10px] text-slate-400 dark:text-zinc-600">
                        {k.id.slice(0, 8)}
                      </span>
                    </td>
                    <td className="tabular-nums text-slate-500 dark:text-zinc-400">
                      {fmt(k.silinmeTarihi)}
                    </td>
                    <td className="text-slate-500 dark:text-zinc-400">
                      {k.silenKullaniciId
                        ? (kullaniciAdi[k.silenKullaniciId] ?? k.silenKullaniciId)
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-slate-400 dark:text-zinc-500">
        Gösterilen: {gosterilen.length} / {kayitlar.length} kayıt. Model başına en yeni 200
        kayıt listelenir; daha eskisi için denetim kaydına bakın.
      </p>
    </div>
  );
}
