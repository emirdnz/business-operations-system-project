"use client";

import type { FieldError, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { ERP_FIELD_ERROR } from "@/lib/ui-classes";
import { sanitizePaymentTermDay } from "@/lib/payment-term";

type Props = {
  register: UseFormRegister<any>;
  setValue: UseFormSetValue<any>;
  error?: FieldError;
  inputCls: string;
  errorCls: string;
  name?: string;
};

const BLOCKED_KEYS = new Set(["-", "+", "e", "E", ".", ",", " "]);

export default function PaymentTermDayInput({
  register,
  setValue,
  error,
  inputCls,
  errorCls,
  name = "paymentTermDayOfMonth",
}: Props) {
  const { onChange, onBlur, ref, name: fieldName } = register(name, {
    valueAsNumber: true,
    validate: (v) => {
      if (v === undefined || v === null || Number.isNaN(v)) {
        return "1–31 arası bir gün giriniz.";
      }
      if (!Number.isInteger(v) || v < 1 || v > 31) {
        return "Gün 1 ile 31 arasında olmalıdır.";
      }
      return true;
    },
  });

  const applyValue = (raw: string) => {
    const sanitized = sanitizePaymentTermDay(raw);
    setValue(name, sanitized as never, { shouldValidate: true, shouldDirty: true });
    return sanitized != null ? String(sanitized) : "";
  };

  return (
    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
      Ödeme Günü
      <input
        ref={ref}
        name={fieldName}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={2}
        placeholder="1–31"
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (BLOCKED_KEYS.has(e.key)) e.preventDefault();
        }}
        onChange={(e) => {
          const next = applyValue(e.target.value);
          e.target.value = next;
          onChange(e);
        }}
        onPaste={(e) => {
          e.preventDefault();
          const next = applyValue(e.clipboardData.getData("text"));
          (e.target as HTMLInputElement).value = next;
          setValue(name, next ? Number(next) : undefined, {
            shouldValidate: true,
            shouldDirty: true,
          });
        }}
        className={`mt-1.5 ${inputCls} ${error ? ERP_FIELD_ERROR : ""}`}
      />
      {error && <p className={errorCls}>{error.message}</p>}
    </label>
  );
}
