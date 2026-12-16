"use client";

import { useEffect, useState } from "react";

type Rates = { USD: { sell: number }; EUR: { sell: number }; sourceLabel?: string; live?: boolean };

const fmt = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function FxTicker() {
  const [rates, setRates] = useState<Rates | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/fx-rates", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Rates | null) => {
        if (d?.USD?.sell && d?.EUR?.sell) setRates(d);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  if (!rates) return null;
  return (
    <span className="tabular-nums" title={rates.sourceLabel ? `Satış kuru · ${rates.sourceLabel}` : "Satış kuru"}>
      {" · "}USD {fmt(rates.USD.sell)} · EUR {fmt(rates.EUR.sell)}
    </span>
  );
}
