"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  type CariPartyOption,
  type QuotePartyType,
  cariPartyKey,
  parseCariPartyKey,
  parseLegacyTurkishPartyValue,
  PARTY_BADGE,
  matchesCariSearch,
  legacyTurkishPartyValue,
} from "@/lib/quote-party";

export type SearchableCariSelectFormBinding = "split" | "partyId" | "legacy-tr" | "customerId" | "supplierId" | "none";

type Props = {
  parties: CariPartyOption[];
  value: string;
  onChange: (value: string, party: CariPartyOption | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  inputClassName?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  filterPartyTypes?: QuotePartyType[];
  formBinding?: SearchableCariSelectFormBinding;
  disabled?: boolean;
};

const LIST_HEIGHT = 320;

export default function SearchableCariSelect({
  parties,
  value,
  onChange,
  placeholder = "Cari seçin...",
  searchPlaceholder = "Firma adı veya cari kodu ara…",
  className = "",
  inputClassName = "",
  allowEmpty = false,
  emptyLabel = "— Cari Yok —",
  filterPartyTypes,
  formBinding = "split",
  disabled = false,
}: Props) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const scopedParties = useMemo(
    () =>
      filterPartyTypes?.length
        ? parties.filter((p) => filterPartyTypes.includes(p.partyType))
        : parties,
    [parties, filterPartyTypes],
  );

  const selected = useMemo(() => {
    if (!value) return null;
    if (formBinding === "partyId" || formBinding === "customerId" || formBinding === "supplierId") {
      const type =
        formBinding === "customerId"
          ? "MUSTERI"
          : formBinding === "supplierId"
            ? "TEDARIKCI"
            : undefined;
      return (
        scopedParties.find((p) => p.id === value && (!type || p.partyType === type)) ??
        parties.find((p) => p.id === value && (!type || p.partyType === type)) ??
        null
      );
    }
    if (formBinding === "legacy-tr") {
      const parsed = parseLegacyTurkishPartyValue(value);
      if (!parsed) return null;
      return parties.find((p) => p.partyType === parsed.partyType && p.id === parsed.id) ?? null;
    }
    return parties.find((p) => cariPartyKey(p.partyType, p.id) === value) ?? null;
  }, [value, parties, scopedParties, formBinding]);

  const filtered = useMemo(
    () => scopedParties.filter((p) => matchesCariSearch(p, query)),
    [scopedParties, query],
  );

  const customers = filtered.filter((p) => p.partyType === "MUSTERI");
  const suppliers = filtered.filter((p) => p.partyType === "TEDARIKCI");
  const flatFiltered = useMemo(() => [...customers, ...suppliers], [customers, suppliers]);

  const parsed = formBinding === "split" && value ? parseCariPartyKey(value) : null;

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const t = window.setTimeout(() => searchRef.current?.focus(), 0);
    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function emitValue(party: CariPartyOption | null) {
    if (!party) {
      onChange("", null);
      return;
    }
    if (formBinding === "partyId" || formBinding === "customerId" || formBinding === "supplierId") {
      onChange(party ? party.id : "", party);
    } else if (formBinding === "legacy-tr") {
      onChange(legacyTurkishPartyValue(party), party);
    } else {
      onChange(cariPartyKey(party.partyType, party.id), party);
    }
  }

  function pick(party: CariPartyOption) {
    emitValue(party);
    setOpen(false);
    setQuery("");
  }

  function openList() {
    const el = rootRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      let limitBottom = window.innerHeight;
      let limitTop = 0;
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowY)) {
          const pr = p.getBoundingClientRect();
          limitBottom = Math.min(limitBottom, pr.bottom);
          limitTop = Math.max(limitTop, pr.top);
          break;
        }
      }
      const below = limitBottom - r.bottom;
      const above = r.top - limitTop;
      setDropUp(below < LIST_HEIGHT && above > below);
    }
    setOpen(true);
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      openList();
    }
  }

  function handleSearchKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(flatFiltered.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && flatFiltered[activeIndex]) {
      e.preventDefault();
      pick(flatFiltered[activeIndex]);
    }
  }

  const triggerCls = `flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-[var(--color-text)] dark:focus:border-zinc-500 dark:focus:ring-zinc-500/20 disabled:cursor-not-allowed disabled:opacity-60 ${inputClassName}`;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        id={`${listboxId}-trigger`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => {
          if (disabled) return;
          if (open) setOpen(false);
          else openList();
        }}
        onKeyDown={handleTriggerKeyDown}
        className={triggerCls}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selected ? (
            <>
              <PartyBadge partyType={selected.partyType} />
              <span className="truncate">{selected.companyName}</span>
              <span className="hidden shrink-0 font-mono text-[10px] text-slate-400 sm:inline">{selected.code}</span>
            </>
          ) : (
            <span className="text-slate-400">{placeholder}</span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute z-[120] ${dropUp ? "bottom-full mb-1" : "mt-1"} w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)]`}
        >
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-white/10">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-[var(--color-heading)]"
              aria-label="Cari ara"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="rounded p-0.5 text-slate-400 hover:text-slate-600"
                aria-label="Aramayı temizle"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-labelledby={`${listboxId}-trigger`}
            className="max-h-64 overflow-y-auto py-1"
          >
            {allowEmpty && !query && (
              <li role="option" aria-selected={!value}>
                <button
                  type="button"
                  onClick={() => {
                    emitValue(null);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full px-3 py-2 text-left text-sm text-slate-500 transition hover:bg-slate-50 dark:hover:bg-white/5"
                >
                  {emptyLabel}
                </button>
              </li>
            )}

            {scopedParties.length === 0 ? (
              <li className="px-3 py-3 text-sm text-slate-400">Aktif cari bulunamadı.</li>
            ) : filtered.length === 0 ? (
              <li className="px-3 py-3 text-sm text-slate-400">“{query}” için sonuç yok.</li>
            ) : (
              <>
                {customers.length > 0 && (
                  <PartyGroup
                    label="Müşteriler"
                    parties={customers}
                    selected={selected}
                    activeIndex={activeIndex}
                    startIndex={allowEmpty && !query ? 1 : 0}
                    onPick={pick}
                  />
                )}
                {suppliers.length > 0 && (
                  <PartyGroup
                    label="Tedarikçiler"
                    parties={suppliers}
                    selected={selected}
                    activeIndex={activeIndex}
                    startIndex={(allowEmpty && !query ? 1 : 0) + customers.length}
                    onPick={pick}
                  />
                )}
              </>
            )}
          </ul>

          {query && filtered.length > 0 && (
            <div className="border-t border-slate-100 px-3 py-1.5 text-[10px] text-slate-400 dark:border-white/10">
              {filtered.length} sonuç · ↑↓ gezin · Enter seç
            </div>
          )}
        </div>
      )}

      {formBinding === "split" && (
        <>
          <input type="hidden" name="partyType" value={parsed?.partyType ?? ""} />
          <input type="hidden" name="customerId" value={parsed?.partyType === "MUSTERI" ? parsed.id : ""} />
          <input type="hidden" name="supplierId" value={parsed?.partyType === "TEDARIKCI" ? parsed.id : ""} />
        </>
      )}
      {formBinding === "partyId" && <input type="hidden" name="partyId" value={value} />}
      {formBinding === "customerId" && <input type="hidden" name="customerId" value={value} />}
      {formBinding === "supplierId" && <input type="hidden" name="supplierId" value={value} />}
      {formBinding === "legacy-tr" && <input type="hidden" name="party" value={value} />}
    </div>
  );
}

function PartyGroup({
  label,
  parties,
  selected,
  activeIndex,
  startIndex,
  onPick,
}: {
  label: string;
  parties: CariPartyOption[];
  selected: CariPartyOption | null;
  activeIndex: number;
  startIndex: number;
  onPick: (party: CariPartyOption) => void;
}) {
  return (
    <li role="presentation">
      <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {label}
      </div>
      <ul role="group" aria-label={label}>
        {parties.map((party, i) => {
          const idx = startIndex + i;
          const isSelected =
            selected?.partyType === party.partyType && selected?.id === party.id;
          const isActive = idx === activeIndex;
          return (
            <li key={cariPartyKey(party.partyType, party.id)} role="option" aria-selected={isSelected}>
              <button
                type="button"
                onClick={() => onPick(party)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-white/5 ${
                  isSelected ? "bg-sky-50/80 dark:bg-sky-500/10" : ""
                } ${isActive ? "ring-1 ring-inset ring-sky-400/40" : ""}`}
              >
                <PartyBadge partyType={party.partyType} />
                <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-[var(--color-heading)]">
                  {party.companyName}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">{party.code}</span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-sky-600" />}
              </button>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function PartyBadge({ partyType }: { partyType: QuotePartyType }) {
  const badge = PARTY_BADGE[partyType];
  return (
    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}>
      {badge.label}
    </span>
  );
}
