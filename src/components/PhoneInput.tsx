"use client";

import { useEffect, useRef, useState, type ClipboardEvent } from "react";
import { ERP_FIELD, ERP_FIELD_ERROR } from "@/lib/ui-classes";
import {
  COMMON_COUNTRIES,
  OTHER_COUNTRIES,
  composePhone,
  countryLabel,
  isKnownCountry,
  parsePhone,
} from "@/lib/phone";

const digits = (s: string) => s.replace(/\D/g, "");

const showNumber = (num: string, country: string) =>
  country === "90" ? num.replace(/^(\d{3})(\d{1,2})?(\d{1,2})?$/, (_, a, b, c) => [a, b, c].filter(Boolean).join(" ")) : num;

type Boxes = { country: string; area: string; number: string };

function toBoxes(value: string | null | undefined): Boxes {
  const p = parsePhone(value);
  return { country: p.country, area: p.area, number: p.number };
}

export default function PhoneInput({
  value,
  onChange,
  name,
  invalid,
  ariaLabel,
  disabled,
}: {
  value: string | null | undefined;
  onChange?: (v: string) => void;
  name?: string;
  invalid?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const [boxes, setBoxes] = useState<Boxes>(() => toBoxes(value));
  const [otherMode, setOtherMode] = useState(() => !isKnownCountry(toBoxes(value).country));
  const last = useRef<string>(typeof value === "string" ? value : "");
  const [hidden, setHidden] = useState<string>(typeof value === "string" ? value : "");

  useEffect(() => {
    const incoming = typeof value === "string" ? value : "";
    if (incoming === last.current) return;
    last.current = incoming;
    const b = toBoxes(incoming);
    setBoxes(b);
    setOtherMode(!isKnownCountry(b.country));
    setHidden(incoming);
  }, [value]);

  const update = (next: Boxes) => {
    setBoxes(next);
    const composed = composePhone(next);
    last.current = composed;
    setHidden(composed);
    onChange?.(composed);
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").trim();
    if (!text) return;
    const n = digits(text).length;
    const looksFull = /^(\+|00)/.test(text) ? n >= 8 : n >= 10;
    if (!looksFull) return;
    const p = parsePhone(text);
    if (!p.exact || !p.area || !p.number) return;
    e.preventDefault();
    setOtherMode(!isKnownCountry(p.country));
    update({ country: p.country, area: p.area, number: p.number });
  };

  const err = invalid ? ERP_FIELD_ERROR : "";
  const isTr = boxes.country === "90";
  const selectValue = otherMode ? "other" : boxes.country;

  return (
    <div className="mt-1.5 flex gap-2">
      <div className="w-36 shrink-0">
        <select
          value={selectValue}
          disabled={disabled}
          aria-label="Ülke kodu"
          onChange={(e) => {
            if (e.target.value === "other") {
              setOtherMode(true);
              update({ ...boxes, country: "" });
            } else {
              setOtherMode(false);
              update({ ...boxes, country: e.target.value });
            }
          }}
          className={`${ERP_FIELD} ${err}`}
        >
          {COMMON_COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>{countryLabel(c)}</option>
          ))}
          <option disabled>──────────</option>
          {OTHER_COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>{countryLabel(c)}</option>
          ))}
          <option value="other">Diğer</option>
        </select>
      </div>
      {otherMode && (
        <div className="w-16 shrink-0">
          <input
            type="text"
            inputMode="numeric"
            value={boxes.country}
            disabled={disabled}
            maxLength={3}
            placeholder="Kod"
            aria-label="Ülke kodu"
            onChange={(e) => update({ ...boxes, country: digits(e.target.value).slice(0, 3) })}
            className={`${ERP_FIELD} ${err} px-2 text-center`}
          />
        </div>
      )}
      <div className="w-20 shrink-0">
        <input
          type="text"
          inputMode="numeric"
          value={boxes.area}
          disabled={disabled}
          maxLength={6}
          placeholder={isTr ? "532" : "Alan"}
          aria-label={ariaLabel ? `${ariaLabel} alan kodu` : "Alan kodu"}
          onChange={(e) => update({ ...boxes, area: digits(e.target.value).slice(0, isTr ? 3 : 5) })}
          onPaste={onPaste}
          className={`${ERP_FIELD} ${err} text-center`}
        />
      </div>
      <div className="min-w-0 flex-1">
        <input
          type="text"
          inputMode="numeric"
          value={showNumber(boxes.number, boxes.country)}
          disabled={disabled}
          maxLength={20}
          placeholder={isTr ? "123 45 67" : "Numara"}
          aria-label={ariaLabel ? `${ariaLabel} numara` : "Numara"}
          onChange={(e) => update({ ...boxes, number: digits(e.target.value).slice(0, isTr ? 7 : 14) })}
          onPaste={onPaste}
          className={`${ERP_FIELD} ${err}`}
        />
      </div>
      {name && <input type="hidden" name={name} value={hidden} />}
    </div>
  );
}
