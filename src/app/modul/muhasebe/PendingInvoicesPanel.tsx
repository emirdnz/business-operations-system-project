"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { muhasebelestirFatura } from "@/app/modul/fatura/actions";
import { ERP_BTN_PRIMARY, ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export type BekleyenFatura = {
  id: string;
  invoiceNo: string;
  issueDate: string;
  tutar: number;
  tip: "SATIS" | "ALIS";
  etiket?: string;
  cari: string;
  muhasebeKodu: string | null;
  giderHesapKodu: string | null;
  paraBirimi?: string;
};

function fmtMoney(n: number) {
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function PendingInvoicesPanel({ faturalar }: { faturalar: BekleyenFatura[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [isleyen, setIsleyen] = useState<string | null>(null);
  const [hatalar, setHatalar] = useState<Record<string, string>>({});
  const [sonuc, setSonuc] = useState<string | null>(null);

  if (faturalar.length === 0) return null;

  function islet(ids: string[]) {
    setSonuc(null);
    startTransition(async () => {
      const yeniHatalar: Record<string, string> = {};
      let basarili = 0;

      for (const id of ids) {
        setIsleyen(id);
        const res = await muhasebelestirFatura(id);
        if (res.ok) basarili++;
        else yeniHatalar[id] = res.error;
      }

      setIsleyen(null);
      setHatalar(yeniHatalar);
      setSonuc(
        basarili > 0
          ? `${basarili} fatura muhasebeleştirildi.${
              Object.keys(yeniHatalar).length > 0 ? ` ${Object.keys(yeniHatalar).length} tanesi işlenemedi.` : ""
            }`
          : "Hiçbir fatura işlenemedi.",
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
            <h2 className={`text-sm font-semibold ${ERP_HEADING}`}>
              Muhasebeleşmemiş fatura ({faturalar.length})
            </h2>
            <p className={`mt-0.5 text-xs ${ERP_MUTED}`}>
              Kesilmiş ama muhasebe fişi oluşmamış faturalar. En sık sebep: carinin hesap kodu
              tanımlı değil. Alış faturasında ayrıca tedarikçi kartındaki gider/stok hesabı da
              dolu olmalı. Dövizli faturanın fişi kurla elle kesilir.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => islet(faturalar.map((f) => f.id))}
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
              <th>Fatura No</th>
              <th>Tarih</th>
              <th>Tür</th>
              <th>Cari</th>
              <th>Hesap Kodu</th>
              <th className="text-right">Tutar</th>
              <th className="text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {faturalar.map((f) => (
              <tr key={f.id}>
                <td className="font-mono text-xs font-medium">
                  <Link
                    href={`/modul/fatura/${f.id}`}
                    className="inline-flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
                  >
                    {f.invoiceNo}
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </td>
                <td>{f.issueDate}</td>
                <td>
                  <span
                    className={
                      f.tip === "ALIS"
                        ? "inline-flex rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                        : "inline-flex rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                    }
                  >
                    {f.etiket ?? (f.tip === "ALIS" ? "Alış" : "Satış")}
                  </span>
                </td>
                <td className="max-w-[200px] truncate">{f.cari}</td>
                <td>
                  {!f.muhasebeKodu ? (
                    <Link
                      href="/modul/muhasebe/cari-esleme"
                      className="text-xs font-medium text-rose-700 hover:underline dark:text-rose-400"
                    >
                      Cari kodu yok →
                    </Link>
                  ) : f.tip === "ALIS" && !f.giderHesapKodu ? (
                    <Link
                      href="/modul/muhasebe/cari-esleme"
                      className="text-xs font-medium text-rose-700 hover:underline dark:text-rose-400"
                    >
                      Gider hesabı yok →
                    </Link>
                  ) : (
                    <span className="font-mono text-xs">
                      {f.muhasebeKodu}
                      {f.giderHesapKodu && (
                        <span className={ERP_MUTED}> / {f.giderHesapKodu}</span>
                      )}
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums">
                  {fmtMoney(f.tutar)}
                  {f.paraBirimi && f.paraBirimi !== "TRY" && (
                    <span className="ml-1 rounded bg-amber-100 px-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                      {f.paraBirimi}
                    </span>
                  )}
                </td>
                <td className="text-right">
                  <button
                    type="button"
                    onClick={() => islet([f.id])}
                    disabled={pending}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300"
                  >
                    {isleyen === f.id ? "İşleniyor…" : "Muhasebeleştir"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {Object.keys(hatalar).length > 0 && (
        <ul className="mt-3 space-y-1">
          {faturalar
            .filter((f) => hatalar[f.id])
            .map((f) => (
              <li
                key={f.id}
                className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong className="font-mono">{f.invoiceNo}</strong> — {hatalar[f.id]}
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
