"use client";

import { useEffect } from "react";

function setNativeValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

function isNumberInput(t: EventTarget | null): t is HTMLInputElement {
  return t instanceof HTMLInputElement && t.type === "number" && !t.readOnly && !t.disabled;
}

export default function NumberFieldFix() {
  useEffect(() => {
    let justSelected: HTMLInputElement | null = null;

    const onFocusIn = (e: FocusEvent) => {
      const el = e.target;
      if (!isNumberInput(el) || Number(el.value) !== 0 || el.value === "") return;
      el.select();
      justSelected = el;
    };

    const onMouseUp = (e: MouseEvent) => {
      if (justSelected && e.target === justSelected) e.preventDefault();
      justSelected = null;
    };

    const onFocusOut = (e: FocusEvent) => {
      const el = e.target;
      if (!isNumberInput(el)) return;
      if (/^-?0\d/.test(el.value)) setNativeValue(el, String(Number(el.value)));
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("mouseup", onMouseUp, true);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("mouseup", onMouseUp, true);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return null;
}
