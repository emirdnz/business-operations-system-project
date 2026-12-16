"use client";

import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value"> & { value: number };

export default function NumInput({ value, onChange, onBlur, type = "number", ...rest }: Props) {
  const [raw, setRaw] = useState<string | null>(null);
  const shown = raw !== null && Number(raw) === value ? raw : value ? String(value) : "";

  return (
    <input
      {...rest}
      type={type}
      value={shown}
      onChange={(e) => {
        setRaw(e.target.value);
        onChange?.(e);
      }}
      onBlur={(e) => {
        setRaw(null);
        onBlur?.(e);
      }}
    />
  );
}
