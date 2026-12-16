"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Package } from "lucide-react";
import { normalizeCariSearch } from "@/lib/quote-party";

export type SearchableProduct = {
  id: string;
  code: string;
  name: string;
  unit?: string;
  currentStock?: number;
  partyProductCode?: string | null;
  rawMaterial?: string | null;
  netWeightGr?: number | null;
};

type Props = {
  products: SearchableProduct[];
  value: string;
  onChange: (value: string) => void;
  onSelect: (product: SearchableProduct) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  required?: boolean;
  maxLength?: number;
  disabled?: boolean;
};

function matchesProduct(p: SearchableProduct, query: string): boolean {
  const q = normalizeCariSearch(query);
  if (!q) return true;
  return (
    normalizeCariSearch(p.name).includes(q) ||
    normalizeCariSearch(p.code).includes(q) ||
    normalizeCariSearch(p.partyProductCode || "").includes(q)
  );
}

export default function SearchableProductInput({
  products,
  value,
  onChange,
  onSelect,
  placeholder = "Ürün ara veya yaz…",
  className = "",
  inputClassName = "",
  required = false,
  maxLength,
  disabled = false,
}: Props) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => setMounted(true), []);

  const filtered = useMemo(() => {
    const q = value.trim();
    if (!q) return products.slice(0, 12);
    return products.filter((p) => matchesProduct(p, q)).slice(0, 20);
  }, [products, value]);

  function updateCoords() {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setCoords({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 280) });
  }

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
    function onScrollOrResize() {
      updateCoords();
    }
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, filtered.length, value]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || listRef.current?.contains(t)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filtered, open]);

  function pick(product: SearchableProduct) {
    onSelect(product);
    onChange(product.name);
    setOpen(false);
    inputRef.current?.blur();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp") && filtered.length > 0) {
      setOpen(true);
      e.preventDefault();
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      pick(filtered[activeIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  }

  const showList = open && filtered.length > 0 && coords;
  const showEmpty = open && value.trim() && filtered.length === 0 && coords;

  const dropdown =
    mounted &&
    coords &&
    (showList || showEmpty) &&
    createPortal(
      <div
        ref={listRef}
        style={{ position: "fixed", top: coords.top, left: coords.left, width: coords.width, zIndex: 200 }}
      >
        {showList && (
          <ul
            id={listboxId}
            role="listbox"
            className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-white/15 dark:bg-[#1A1A1A]"
          >
            {filtered.map((p, idx) => {
              const active = idx === activeIndex;
              return (
                <li key={p.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    className={`flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition ${
                      active
                        ? "bg-sky-50 text-sky-900 dark:bg-sky-500/20 dark:text-sky-100"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5"
                    }`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(p)}
                  >
                    <Package className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] opacity-70">
                        <span className="font-mono">{p.code}</span>
                        {p.unit != null && p.currentStock != null && (
                          <span>
                            Stok: {p.currentStock} {p.unit}
                          </span>
                        )}
                        {p.partyProductCode && <span>Cari: {p.partyProductCode}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {showEmpty && (
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500 shadow-lg dark:border-white/15 dark:bg-[#1A1A1A] dark:text-slate-400">
            Eşleşen stok yok — serbest metin olarak kalır.
          </div>
        )}
      </div>,
      document.body,
    );

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        required={required}
        maxLength={maxLength}
        disabled={disabled}
        placeholder={placeholder}
        className={inputClassName}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        autoComplete="off"
        onFocus={() => {
          updateCoords();
          setOpen(true);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {dropdown}
    </div>
  );
}
