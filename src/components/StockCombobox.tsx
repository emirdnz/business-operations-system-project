"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Package, X } from "lucide-react";
import { normalizeCariSearch } from "@/lib/quote-party";
import type { SearchableProduct } from "@/components/SearchableProductInput";

export type CustomerPartOption = {
  partyId: string;
  materialId: string;
  customerPartCode: string;
};

export function resolvePartyProductCode(
  materialId: string,
  partyId: string | null | undefined,
  materialPartyCode: string | null | undefined,
  customerParts: CustomerPartOption[],
): string {
  if (partyId) {
    const hit = customerParts.find(
      (p) => p.partyId === partyId && p.materialId === materialId,
    );
    if (hit?.customerPartCode) return hit.customerPartCode;
  }
  return materialPartyCode?.trim() || "";
}

type Props = {
  products: SearchableProduct[];
  selectedId: string;
  selectedCode: string;
  onSelect: (product: SearchableProduct) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  required?: boolean;
  disabled?: boolean;
  customerParts?: CustomerPartOption[];
  partyId?: string | null;
};

function matchesProduct(p: SearchableProduct, query: string, cariKod?: string): boolean {
  const q = normalizeCariSearch(query);
  if (!q) return true;
  return (
    normalizeCariSearch(p.name).includes(q) ||
    normalizeCariSearch(p.code).includes(q) ||
    normalizeCariSearch(p.partyProductCode || "").includes(q) ||
    normalizeCariSearch(cariKod || "").includes(q)
  );
}

export default function StockCombobox({
  products,
  selectedId,
  selectedCode,
  onSelect,
  onClear,
  placeholder = "Stok kodu ara / seç…",
  className = "",
  inputClassName = "",
  required = false,
  disabled = false,
  customerParts = [],
  partyId = null,
}: Props) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => setMounted(true), []);

  const displayValue = open ? query : selectedCode;

  const cariKodlari = useMemo(() => {
    const map = new Map<string, string>();
    if (!partyId) return map;
    for (const cp of customerParts) {
      if (cp.partyId === partyId && cp.customerPartCode) {
        map.set(cp.materialId, cp.customerPartCode);
      }
    }
    return map;
  }, [customerParts, partyId]);

  const filtered = useMemo(() => {
    const q = open ? query.trim() : "";
    if (!q) return products.slice(0, 20);
    return products.filter((p) => matchesProduct(p, q, cariKodlari.get(p.id))).slice(0, 30);
  }, [products, query, open, cariKodlari]);

  function updateCoords() {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setCoords({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 300) });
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
  }, [open, filtered.length, query]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || listRef.current?.contains(t)) return;
      setOpen(false);
      setQuery("");
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filtered, open]);

  function pick(product: SearchableProduct) {
    onSelect(product);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp") && filtered.length > 0) {
      setOpen(true);
      setQuery("");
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
      setQuery("");
    }
  }

  const showList = open && filtered.length > 0 && coords;
  const showEmpty = open && query.trim() && filtered.length === 0 && coords;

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
              const selected = p.id === selectedId;
              const cariKod = cariKodlari.get(p.id);
              return (
                <li key={p.id} role="option" aria-selected={active || selected}>
                  <button
                    type="button"
                    className={`flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition ${
                      active || selected
                        ? "bg-sky-50 text-sky-900 dark:bg-sky-500/20 dark:text-sky-100"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5"
                    }`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(p)}
                  >
                    <Package className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="min-w-0 truncate font-mono font-semibold">{p.code}</span>
                        {cariKod && (
                          <span className="shrink-0 rounded bg-sky-100 px-1.5 py-px font-mono text-[10px] font-semibold text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                            {cariKod}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] opacity-80">{p.name}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] opacity-70">
                        {p.unit != null && p.currentStock != null && (
                          <span>
                            Stok: {p.currentStock} {p.unit}
                          </span>
                        )}
                        {!cariKod && p.partyProductCode && <span>Cari: {p.partyProductCode}</span>}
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
            Eşleşen stok yok. Önce stok kartı oluşturun.
          </div>
        )}
      </div>,
      document.body,
    );

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          type="text"
          value={displayValue}
          required={required && !selectedId}
          disabled={disabled}
          placeholder={placeholder}
          className={`min-w-0 flex-1 font-mono ${inputClassName}`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          onFocus={() => {
            setQuery("");
            updateCoords();
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {selectedId && onClear && !disabled && (
          <button
            type="button"
            title="Seçimi temizle"
            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
            onClick={() => {
              onClear();
              setQuery("");
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {required && (
        <input type="text" className="sr-only" tabIndex={-1} value={selectedId} required readOnly aria-hidden />
      )}
      {dropdown}
    </div>
  );
}
