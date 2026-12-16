"use client";

import { DURATION_UNITS, type DurationUnit } from "@/lib/duration";

type Props = {
  value: number | null;
  unit: DurationUnit;
  onChange: (value: number | null, unit: DurationUnit) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  min?: number;
};

export default function DurationInput({
  value,
  unit,
  onChange,
  disabled = false,
  placeholder = "Süre",
  className = "",
  min = 0,
}: Props) {
  const fieldCls =
    "erp-field min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200";

  return (
    <div className={`inline-flex w-full overflow-hidden rounded-lg border border-slate-200 shadow-sm dark:border-white/10 ${className}`}>
      <input
        type="number"
        min={min}
        step="any"
        value={value ?? ""}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === "" ? null : Number(raw), unit);
        }}
        disabled={disabled}
        placeholder={placeholder}
        className={`${fieldCls} w-[4.5rem] rounded-none border-0 border-r border-slate-200 dark:border-white/10`}
      />
      <select
        value={unit}
        onChange={(e) => onChange(value, e.target.value as DurationUnit)}
        disabled={disabled}
        className={`${fieldCls} flex-1 rounded-none border-0 bg-slate-50 px-1.5 dark:bg-zinc-900/60`}
      >
        {DURATION_UNITS.map((u) => (
          <option key={u.value} value={u.value}>
            {u.label}
          </option>
        ))}
      </select>
    </div>
  );
}
