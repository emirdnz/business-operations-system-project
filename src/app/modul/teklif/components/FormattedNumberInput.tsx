import React, { useState, useEffect } from "react";

export default function FormattedNumberInput({ value, onChange, className, maxVal, useGrouping = true, ...props }: any) {
  const parseLocalNum = (s: string) => {
    if (!s) return 0;
    const clean = s.replace(/\./g, "").replace(",", ".");
    return Number(clean) || 0;
  };

  const [str, setStr] = useState(() => value ? new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 4, useGrouping }).format(value) : "");
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    const currentNum = parseLocalNum(str);
    if (currentNum !== value) {
      setStr(value ? new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 4, useGrouping }).format(value) : "");
    }
  }, [value, str, useGrouping]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/[^0-9.,]/g, '');
    const commaCount = (val.match(/,/g) || []).length;
    if (commaCount > 1) {
      val = val.substring(0, val.lastIndexOf(","));
    }

    if (val === "") {
      setStr("");
      onChange(0);
      return;
    }

    let num = parseLocalNum(val);
    if (maxVal != null && num > maxVal) {
      num = maxVal;
      setClamped(true);
    } else if (clamped) {
      setClamped(false);
    }

    if (val.endsWith(",")) {
      setStr(new Intl.NumberFormat("tr-TR", { useGrouping }).format(Math.floor(num)) + ",");
    } else if (val.includes(",")) {
      const parts = val.split(",");
      const intPart = new Intl.NumberFormat("tr-TR", { useGrouping }).format(parseLocalNum(parts[0]));
      setStr(intPart + "," + parts[1]);
    } else {
      setStr(new Intl.NumberFormat("tr-TR", { useGrouping }).format(num));
    }
    onChange(num);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '.') {
      e.preventDefault();
      const target = e.target as HTMLInputElement;
      const start = target.selectionStart || 0;
      const end = target.selectionEnd || 0;
      const val = target.value;
      const newVal = val.slice(0, start) + ',' + val.slice(end);
      
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      nativeInputValueSetter?.call(target, newVal);
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  return (
    <>
      <input
        type="text"
        inputMode="decimal"
        value={str}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={className}
        {...props}
      />
      {clamped && (
        <span className="mt-1 block text-[11px] font-medium leading-snug text-amber-700 dark:text-amber-400">
          En fazla {new Intl.NumberFormat("tr-TR").format(maxVal)} girilebilir — değer sınıra çekildi.
        </span>
      )}
    </>
  );
}
