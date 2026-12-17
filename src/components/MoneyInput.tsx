"use client";

import { useEffect, useRef, useState } from "react";
import FormattedNumberInput from "@/app/modul/teklif/components/FormattedNumberInput";

export default function MoneyInput({
  name,
  defaultValue,
  className,
  placeholder,
  required,
  maxVal = 999999999.99,
  ariaLabel,
  onValueChange,
  id,
  disabled,
  readOnly,
}: {
  name: string;
  defaultValue?: number | string | null;
  className?: string;
  placeholder?: string;
  required?: boolean;
  maxVal?: number;
  ariaLabel?: string;
  onValueChange?: (n: number) => void;
  id?: string;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  const initial = Number(defaultValue) || 0;
  const [value, setValue] = useState<number>(initial);
  const hiddenRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = hiddenRef.current?.form;
    if (!form) return;
    const onReset = () => setValue(initial);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [initial]);

  return (
    <>
      <FormattedNumberInput
        value={value}
        onChange={(n: number) => {
          setValue(n);
          onValueChange?.(n);
        }}
        maxVal={maxVal}
        className={className}
        placeholder={placeholder}
        required={required}
        aria-label={ariaLabel}
        id={id}
        disabled={disabled}
        readOnly={readOnly}
      />
      <input ref={hiddenRef} type="hidden" name={name} value={value ? String(value) : ""} />
    </>
  );
}
