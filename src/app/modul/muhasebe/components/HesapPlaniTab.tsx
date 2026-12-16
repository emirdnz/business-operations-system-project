"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createHesap } from "../actions";
import { ERP_BTN_PRIMARY, ERP_FIELD, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

type HesapRow = {
  id: string;
  kodu: string;
  adi: string;
  bakiyeKarakteri: string;
  calismaDurumu?: string | boolean | null;
};

function isActive(status: HesapRow["calismaDurumu"]) {
  if (typeof status === "boolean") return status;
  if (!status) return true;
  return String(status).toUpperCase() === "AKTIF";
}

function bakiyeLabel(v: string) {
  if (v === "BORC") return "Borç";
  if (v === "ALACAK") return "Alacak";
  if (v === "CIFT") return "Çift";
  return v;
}

export default function HesapPlaniTab({ hesaplar }: { hesaplar: Record<string, unknown>[] }) {
  const router = useRouter();
  const rows = hesaplar as unknown as HesapRow[];
  const [kodu, setKodu] = useState("");
  const [adi, setAdi] = useState("");
  const [bakiyeKarakteri, setBakiyeKarakteri] = useState<"BORC" | "ALACAK" | "CIFT">("BORC");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOkMsg(null);
    const res = await createHesap({ kodu, adi, bakiyeKarakteri });
    if (!res.success) {
      setError(res.error || "Hesap eklenemedi.");
    } else {
      setKodu("");
      setAdi("");
      setOkMsg("Hesap eklendi.");
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:flex-row sm:items-end"
      >
        <label className="min-w-0 flex-1 text-xs font-medium text-slate-500">
          Kod
          <input
            type="text"
            required
            value={kodu}
            onChange={(e) => setKodu(e.target.value)}
            placeholder="120.01.001"
            className={`${ERP_FIELD} mt-1`}
          />
        </label>
        <label className="min-w-0 flex-[1.4] text-xs font-medium text-slate-500">
          Ad
          <input
            type="text"
            required
            value={adi}
            onChange={(e) => setAdi(e.target.value)}
            placeholder="Hesap adı"
            className={`${ERP_FIELD} mt-1`}
          />
        </label>
        <label className="w-full text-xs font-medium text-slate-500 sm:w-36">
          Bakiye
          <select
            value={bakiyeKarakteri}
            onChange={(e) => setBakiyeKarakteri(e.target.value as "BORC" | "ALACAK" | "CIFT")}
            className={`${ERP_FIELD} mt-1`}
          >
            <option value="BORC">Borç</option>
            <option value="ALACAK">Alacak</option>
            <option value="CIFT">Çift</option>
          </select>
        </label>
        <button type="submit" disabled={loading} className={`${ERP_BTN_PRIMARY} shrink-0 disabled:opacity-50`}>
          {loading ? "…" : "Ekle"}
        </button>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      {okMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{okMsg}</p>}

      <div className={ERP_TABLE_WRAP}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              <th>Kod</th>
              <th>Ad</th>
              <th>Bakiye</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => {
              const active = isActive(h.calismaDurumu);
              return (
                <tr key={h.id}>
                  <td className="font-mono text-xs font-medium">{h.kodu}</td>
                  <td>{h.adi}</td>
                  <td className={ERP_MUTED}>{bakiyeLabel(h.bakiyeKarakteri)}</td>
                  <td>
                    <span
                      className={`text-xs font-medium ${
                        active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                      }`}
                    >
                      {active ? "Aktif" : "Pasif"}
                    </span>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className={`py-8 text-center ${ERP_MUTED}`}>
                  Henüz hesap yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
