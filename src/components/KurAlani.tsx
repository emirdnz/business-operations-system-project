"use client";

import { useEffect, useState } from "react";
import MoneyInput from "@/components/MoneyInput";

export default function KurAlani({
  currency,
  yon,
  defaultValue,
  className,
  name = "exchangeRate",
}: {
  currency: string;
  yon: "alis" | "satis";
  defaultValue?: number | null;
  className?: string;
  name?: string;
}) {
  const [oneri, setOneri] = useState<{ currency: string; kur: number } | null>(null);

  useEffect(() => {
    if (currency === "TRY" || defaultValue) return;
    const ctrl = new AbortController();
    fetch("/api/fx-rates", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Record<string, unknown> | null) => {
        if (!d || d.source === "FALLBACK") return;
        const cift = d[currency] as { buy?: number; sell?: number } | undefined;
        const kur = yon === "alis" ? cift?.buy : cift?.sell;
        if (kur) setOneri({ currency, kur: Math.round(kur * 10000) / 10000 });
      })
      .catch(() => {
      });
    return () => ctrl.abort();
  }, [currency, yon, defaultValue]);

  if (currency === "TRY") return null;
  const ilk = defaultValue ?? (oneri?.currency === currency ? oneri.kur : null);
  return (
    <MoneyInput
      key={`${currency}-${ilk ?? 0}`}
      name={name}
      defaultValue={ilk}
      className={className}
      placeholder={`Kur (1 ${currency} = ? TL)`}
      ariaLabel={`Kur: 1 ${currency} kaç TL`}
      maxVal={100000}
    />
  );
}
