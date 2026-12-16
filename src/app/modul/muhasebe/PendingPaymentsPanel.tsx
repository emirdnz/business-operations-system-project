"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { muhasebelestirOdeme } from "@/app/modul/fatura/actions";
import { fmtMoney } from "@/lib/money";
import { ERP_BTN_PRIMARY, ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export type BekleyenOdeme = {
  id: string;
  tarih: string;
  tutar: number;
  paraBirimi: string;
  yon: "GELIR" | "GIDER";
  yontem: string;
  aciklama: string;
  invoiceId: string | null;
  cari: string;
  muhasebeKodu: string | null;
};

export default function PendingPaymentsPanel({ odemeler }: { odemeler: BekleyenOdeme[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [isleyen, setIsleyen] = useState<string | null>(null);
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [sonuc, setSonuc] = useState<string | null>(null);

  if (odemeler.length === 0) return null;

  function islet(ids: string[]) {
    setSonuc(null);
    startTransition(async () => {
      const yeniHatalar: Record<string, string> = {};
      let basarili = 0;
      for (const id of ids) {
        setIsleyen(id);
        const res = await muhasebelestirOdeme(id);
        if (res.ok) basarili++;
        else yeniHatalar[id] = res.error;
      }
      setIsleyen(null);
      setHatalar(yeniHatalar);
      const hataSayisi = Object.keys(yeniHatalar).length;
      setSonuc(
        basarili > 0
          ? `${basarili} ödeme muhasebeleştirildi.${hataSayisi > 0 ? ` ${hataSayisi} tanesi işlenemedi.` : ""}`
          : "Hiçbir ödeme işlenemedi.",
      );
      router.refresh();
    });
  }

  return (
    <section className="mb-6 rounded-xl border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-500/40 dark:bg-amber-500/[0.07]">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <h2 className={`text-sm font-semibold ${ERP_HEADING}`}>Muhasebeleşmemiş ödeme ({odemeler.length})</h2>
            <p className={`mt-0.5 text-xs ${ERP_MUTED}`}>
              Faturaya girilmiş ama tahsilat/tediye fişi oluşmamış ödemeler; cari hesabı mizanda kapanmaz.
              En sık sebep: carinin hesap kodu tanımlı değil. Dövizli ödemenin fişi kurla elle kesilir.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => islet(odemeler.map((o) => o.id))}
          disabled={pending}
          className={`${ERP_BTN_PRIMARY} inline-flex items-center gap-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          Tümünü muhasebeleştir
        </button>
      </div>

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Tür</th>
              <th>Fatura</th>
              <th>Cari</th>
              <th>Hesap Kodu</th>
              <th className="text-right">Tutar</th>
              <th className="text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {odemeler.map((o) => (
              <tr key={o.id}>
                <td>{o.tarih}</td>
                <td>
                  <span
                    className={
                      o.yon === "GIDER"
                        ? "inline-flex rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                        : "inline-flex rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                    }
                  >
                    {o.yon === "GIDER" ? "Ödeme" : "Tahsilat"} · {o.yontem}
                  </span>
                </td>
                <td className="max-w-[190px] truncate">
                  {o.invoiceId ? (
                    <Link
                      href={`/modul/fatura/${o.invoiceId}`}
                      className="inline-flex max-w-full items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
                      title={o.aciklama}
                    >
                      <span className="truncate">{o.aciklama}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </Link>
                  ) : (
                    o.aciklama
                  )}
                </td>
                <td className="max-w-[150px] truncate" title={o.cari}>{o.cari}</td>
                <td>
                  {o.muhasebeKodu ? (
                    <span className="font-mono text-xs">{o.muhasebeKodu}</span>
                  ) : (
                    <Link
                      href="/modul/muhasebe/cari-esleme"
                      className="text-xs font-medium text-rose-700 hover:underline dark:text-rose-400"
                    >
                      Cari kodu yok →
                    </Link>
                  )}
                </td>
                <td className="text-right tabular-nums">{fmtMoney(o.tutar, o.paraBirimi)}</td>
                <td className="text-right">
                  <button
                    type="button"
                    onClick={() => islet([o.id])}
                    disabled={pending}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300"
                  >
                    {isleyen === o.id ? "İşleniyor…" : "Muhasebeleştir"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {Object.keys(hatalar).length > 0 && (
        <ul className="mt-3 space-y-1">
          {odemeler
            .filter((o) => hatalar[o.id])
            .map((o) => (
              <li
                key={o.id}
                className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>{o.aciklama}</strong> — {hatalar[o.id]}
                </span>
              </li>
            ))}
        </ul>
      )}

      {sonuc && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {sonuc}
        </p>
      )}
    </section>
  );
}
