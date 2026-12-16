"use client";

import { useEffect, useState } from "react";
import { Printer, AlertTriangle } from "lucide-react";
import { getMizan } from "../actions";
import {
  ERP_BTN_PRIMARY,
  ERP_BTN_SECONDARY,
  ERP_FIELD,
  ERP_MUTED,
  ERP_TABLE,
  ERP_TABLE_WRAP,
} from "@/lib/ui-classes";

type MizanRow = {
  hesapKodu: string;
  adi: string;
  seviye: number;
  borc: number;
  alacak: number;
  bakiyeBorc: number;
  bakiyeAlacak: number;
};

type GenelToplam = {
  borc: number;
  alacak: number;
  bakiyeBorc: number;
  bakiyeAlacak: number;
};

function fmt(n: number) {
  if (!n) return "—";
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function MizanRaporuTab() {
  const [baslangic, setBaslangic] = useState(
    () => new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10),
  );
  const [bitis, setBitis] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mizan, setMizan] = useState<MizanRow[]>([]);
  const [toplam, setToplam] = useState<GenelToplam | null>(null);

  async function loadMizan() {
    setLoading(true);
    setError(null);
    const res = await getMizan(new Date(baslangic), new Date(bitis));
    if (res.success && res.data) {
      setMizan(res.data as MizanRow[]);
      setToplam((res.genelToplam as GenelToplam) ?? null);
    } else {
      setError(res.error || "Mizan alınamadı.");
      setMizan([]);
      setToplam(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadMizan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dengesizlik = toplam ? Math.abs(toplam.borc - toplam.alacak) : 0;
  const dengeli = dengesizlik < 0.01;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:flex-row sm:items-end">
        <label className="text-xs font-medium text-slate-500 sm:w-40">
          Başlangıç
          <input
            type="date"
            value={baslangic}
            onChange={(e) => setBaslangic(e.target.value)}
            className={`${ERP_FIELD} mt-1`}
          />
        </label>
        <label className="text-xs font-medium text-slate-500 sm:w-40">
          Bitiş
          <input type="date" value={bitis} onChange={(e) => setBitis(e.target.value)} className={`${ERP_FIELD} mt-1`} />
        </label>
        <button
          type="button"
          onClick={() => void loadMizan()}
          disabled={loading}
          className={`${ERP_BTN_PRIMARY} shrink-0 disabled:opacity-50`}
        >
          {loading ? "Hesaplanıyor…" : "Getir"}
        </button>
        <a
          href={`/api/muhasebe/mizan/print?baslangic=${baslangic}&bitis=${bitis}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`${ERP_BTN_SECONDARY} inline-flex shrink-0 items-center gap-1.5`}
        >
          <Printer className="h-4 w-4" />
          Yazdır
        </a>
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {toplam && !dengeli && (
        <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Mizan dengesiz — borç ve alacak toplamı arasında{" "}
            <strong className="tabular-nums">{fmt(dengesizlik)} ₺</strong> fark var. Fişlerden biri
            eksik kaydedilmiş olabilir.
          </span>
        </p>
      )}

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Hesap Kodu</th>
              <th>Hesap Adı</th>
              <th className="text-center">PB</th>
              <th className="text-right">Borç</th>
              <th className="text-right">Alacak</th>
              <th className="text-right">Borç Bakiyesi</th>
              <th className="text-right">Alacak Bakiyesi</th>
            </tr>
          </thead>
          <tbody>
            {mizan.map((m) => {
              const anaHesap = m.seviye === 0;
              return (
                <tr
                  key={m.hesapKodu}
                  className={anaHesap ? "bg-slate-50/70 dark:bg-white/[0.04]" : undefined}
                >
                  <td
                    className={`font-mono text-xs ${anaHesap ? "font-bold" : "font-medium"}`}
                    style={{ paddingLeft: `${0.75 + m.seviye * 1.25}rem` }}
                  >
                    {m.hesapKodu}
                  </td>
                  <td className={anaHesap ? "font-semibold" : undefined}>{m.adi}</td>
                  <td className={`text-center text-xs ${ERP_MUTED}`}>{anaHesap ? "" : "TL"}</td>
                  <td className="text-right tabular-nums">{fmt(m.borc)}</td>
                  <td className="text-right tabular-nums">{fmt(m.alacak)}</td>
                  <td className="text-right tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                    {fmt(m.bakiyeBorc)}
                  </td>
                  <td className="text-right tabular-nums font-medium text-rose-600 dark:text-rose-400">
                    {fmt(m.bakiyeAlacak)}
                  </td>
                </tr>
              );
            })}
            {!loading && mizan.length === 0 && (
              <tr>
                <td colSpan={7} className={`py-8 text-center ${ERP_MUTED}`}>
                  Bu aralıkta hareket yok.
                </td>
              </tr>
            )}
          </tbody>
          {toplam && mizan.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold dark:border-white/20 dark:bg-white/[0.07]">
                <td colSpan={3} className="py-2.5">
                  GENEL TOPLAM
                </td>
                <td className="text-right tabular-nums">{fmt(toplam.borc)}</td>
                <td className="text-right tabular-nums">{fmt(toplam.alacak)}</td>
                <td className="text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                  {fmt(toplam.bakiyeBorc)}
                </td>
                <td className="text-right tabular-nums text-rose-700 dark:text-rose-400">
                  {fmt(toplam.bakiyeAlacak)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <p className={`text-xs ${ERP_MUTED}`}>
        Genel toplam yalnızca kebir (ana) hesaplardan alınır — alt kırılımlar üst hesapta zaten
        toplanmıştır.
      </p>
    </div>
  );
}
