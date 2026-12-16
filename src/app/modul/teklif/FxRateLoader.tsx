"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, TrendingUp } from "lucide-react";
import MoneyInput from "@/components/MoneyInput";

type FxApiResponse = {
  USD: { buy: number; sell: number };
  EUR: { buy: number; sell: number };
  GBP?: { buy: number; sell: number };
  CHF?: { buy: number; sell: number };
  extraSourceLabels?: Partial<Record<"GBP" | "CHF", string>>;
  date: string;
  source?: string;
  sourceLabel?: string;
  live?: boolean;
  syncedAt?: string;
};

type Props = {
  currency: string;
  onRate: (rate: number | null) => void;
};

function formatRate(value: number): string {
  return value.toFixed(4);
}

function formatSyncedAt(iso?: string): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function FxRateLoader({ currency, onRate }: Props) {
  const [buyRate, setBuyRate] = useState<number | null>(null);
  const [sellRate, setSellRate] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [syncedAt, setSyncedAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRates = useCallback(
    async (refresh = false) => {
      if (currency === "TRY") {
        setBuyRate(null);
        setSellRate(null);
        setError(null);
        onRate(null);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const url = refresh ? "/api/fx-rates?refresh=1" : "/api/fx-rates";
        const res = await fetch(url);
        if (!res.ok) throw new Error("Kur verisi alınamadı.");
        const data = (await res.json()) as FxApiResponse;
        const pair = data[currency as "USD" | "EUR" | "GBP" | "CHF"];
        if (!pair?.buy || !pair?.sell) throw new Error("Kur verisi eksik.");

        setBuyRate(pair.buy);
        setSellRate(pair.sell);
        const extraLabel = data.extraSourceLabels?.[currency as "GBP" | "CHF"];
        setDate(extraLabel ? "" : data.date);
        setSourceLabel(extraLabel ?? data.sourceLabel ?? "Ziraat Bankası - Canlı");
        setSyncedAt(data.syncedAt ?? new Date().toISOString());
        onRate(pair.sell);
      } catch {
        setBuyRate(null);
        setSellRate(null);
        setError("Güncel kur alınamadı. Yenileyin ya da kuru elle yazın:");
        onRate(null);
      } finally {
        setLoading(false);
      }
    },
    [currency, onRate],
  );

  useEffect(() => {
    void loadRates(false);
  }, [loadRates]);

  if (currency === "TRY") return null;

  const yenileBtn = (
    <button
      type="button"
      onClick={() => void loadRates(true)}
      disabled={loading}
      title="Banka gişe kurlarını yenile"
      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200"
    >
      <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
      Yenile
    </button>
  );

  if (error && !buyRate && !sellRate) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-500/30 dark:bg-amber-500/10">
        <p className="text-xs text-amber-800 dark:text-amber-200">{error}</p>
        <div className="w-40">
          <MoneyInput
            name="elleKur"
            placeholder={`1 ${currency} = ? TL`}
            ariaLabel={`Kur: 1 ${currency} kaç TL`}
            maxVal={100000}
            onValueChange={(n) => onRate(n > 0 ? n : null)}
            className="erp-field w-full rounded-md px-2 py-1.5 text-sm outline-none"
          />
        </div>
        {yenileBtn}
      </div>
    );
  }

  if (!buyRate || !sellRate) return null;

  const ayrac = <span className="hidden h-9 w-px bg-slate-200 sm:block dark:bg-white/10" />;

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 dark:border-white/10 dark:bg-white/[0.03]">
      <span className="inline-flex items-center gap-2">
        <TrendingUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
        <span className="text-sm font-semibold tracking-wide text-slate-700 dark:text-zinc-200">
          {currency}/TRY
        </span>
      </span>

      {ayrac}

      <span className="flex flex-col items-center leading-tight">
        <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
          Alış
        </span>
        <span className="text-base font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
          {formatRate(buyRate)}
        </span>
      </span>

      {ayrac}

      <span className="flex flex-col items-center leading-tight">
        <span className="text-[10px] font-medium uppercase tracking-wider text-sky-600/80 dark:text-sky-400/80">
          Satış · teklifte kullanılır
        </span>
        <span className="text-lg font-bold tabular-nums text-sky-700 dark:text-sky-300">
          {formatRate(sellRate)}
        </span>
      </span>

      {ayrac}

      <span className="flex items-center gap-2.5 text-[11px] text-slate-400 dark:text-zinc-500">
        <span className="hidden md:inline">
          {sourceLabel}
          {date ? ` · ${date}` : ""}
          {syncedAt ? ` · ${formatSyncedAt(syncedAt)}` : ""}
        </span>
        {yenileBtn}
      </span>
    </div>
  );
}
