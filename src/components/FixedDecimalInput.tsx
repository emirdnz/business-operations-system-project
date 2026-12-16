"use client";

import React, { useState } from "react";

export function digitsToNumber(digits: string, decimals: number): number {
  const clean = digits.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return clean ? Number(clean) / 10 ** decimals : 0;
}

export function formatFixed(value: number, decimals: number): string {
  return value > 0
    ? new Intl.NumberFormat("tr-TR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }).format(value)
    : "";
}

export default function FixedDecimalInput({
  value,
  onChange,
  decimals = 3,
  maxVal,
  className,
  placeholder,
  ...props
}: {
  value: number | null | undefined;
  onChange: (n: number) => void;
  decimals?: number;
  maxVal?: number;
  className?: string;
  placeholder?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [overMax, setOverMax] = useState(false);
  const shown = formatFixed(Number(value) || 0, decimals);

  return (
    <>
      <input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={shown}
        placeholder={placeholder ?? `0,${"0".repeat(decimals)}`}
        onChange={(e) => {
          const n = digitsToNumber(e.target.value, decimals);
          if (maxVal != null && n > maxVal) {
            setOverMax(true);
            return;
          }
          setOverMax(false);
          onChange(n);
        }}
        onFocus={(e) => {
          const el = e.currentTarget;
          requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length));
        }}
        className={`tabular-nums ${className ?? ""}`}
      />
      {overMax && maxVal != null && (
        <span className="mt-1 block text-[11px] font-medium leading-snug text-amber-700 dark:text-amber-400">
          En fazla {new Intl.NumberFormat("tr-TR").format(maxVal)} girilebilir.
        </span>
      )}
    </>
  );
}
