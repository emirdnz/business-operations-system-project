"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { foldText } from "@/lib/list-search";

export type FilterSelect = {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
};

export type FilterDateRange = {
  label: string;
  from: string;
  to: string;
};

export default function ListFilter({
  q,
  placeholder,
  selects = [],
  dateRange,
  resetHref,
  active,
}: {
  q: string;
  placeholder: string;
  selects?: FilterSelect[];
  dateRange?: FilterDateRange;
  resetHref: string;
  active: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [text, setText] = useState(q);
  const [local, setLocal] = useState<Record<string, string>>({});
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const latest = useRef(new URLSearchParams(searchParams.toString()));

  useEffect(() => {
    if (document.activeElement !== inputRef.current) setText(q);
  }, [q]);
  useEffect(() => {
    latest.current = new URLSearchParams(searchParams.toString());
    setLocal({});
  }, [searchParams]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function apply(changes: Record<string, string>) {
    const next = new URLSearchParams(latest.current.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    latest.current = next;
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function setValues(changes: Record<string, string>) {
    setLocal((prev) => ({ ...prev, ...changes }));
    apply(changes);
  }

  function onSearch(value: string) {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: value.trim() }), 250);
  }

  function clearSearch() {
    if (timer.current) clearTimeout(timer.current);
    setText("");
    apply({ q: "" });
  }

  function clearAll() {
    if (timer.current) clearTimeout(timer.current);
    setText("");
    setLocal({});
    setOpenMenu(null);
    latest.current = new URLSearchParams(resetHref.split("?")[1] ?? "");
    startTransition(() => router.replace(resetHref, { scroll: false }));
  }

  const val = (name: string, fallback: string) => local[name] ?? fallback;
  const from = dateRange ? val("from", dateRange.from) : "";
  const to = dateRange ? val("to", dateRange.to) : "";

  return (
    <div
      role="search"
      aria-busy={pending}
      className="mb-4 flex flex-wrap items-center gap-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-panel)] p-1 shadow-sm transition-colors focus-within:border-[var(--color-border-strong)]"
    >
      <label className="group relative flex h-9 min-w-[13rem] flex-1 items-center rounded-lg">
        {pending ? (
          <Loader2 className="pointer-events-none absolute left-2.5 h-4 w-4 animate-spin text-sky-500" />
        ) : (
          <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-[var(--color-text-placeholder)] transition-colors group-focus-within:text-sky-500" />
        )}
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              if (text) clearSearch();
              else inputRef.current?.blur();
            }
            if (e.key === "Enter" && timer.current) {
              clearTimeout(timer.current);
              apply({ q: text.trim() });
            }
          }}
          placeholder={placeholder}
          aria-label="Ara"
          className="h-9 w-full bg-transparent pl-8 pr-14 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-placeholder)]"
        />
        {text ? (
          <button
            type="button"
            onClick={() => {
              clearSearch();
              inputRef.current?.focus();
            }}
            aria-label="Aramayı temizle"
            className="absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-text-placeholder)] transition-colors hover:bg-[var(--color-input)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd
            aria-hidden
            className="pointer-events-none absolute right-2 hidden h-5 min-w-5 items-center justify-center rounded border border-[var(--color-border-subtle)] px-1 font-sans text-[11px] text-[var(--color-text-placeholder)] group-focus-within:hidden sm:flex"
          >
            /
          </kbd>
        )}
      </label>

      {(selects.length > 0 || dateRange) && (
        <span aria-hidden className="mx-0.5 hidden h-5 w-px shrink-0 bg-[var(--color-border-subtle)] sm:block" />
      )}

      {selects.map((s) => (
        <SelectMenu
          key={s.name}
          select={s}
          value={val(s.name, s.value)}
          open={openMenu === s.name}
          onOpenChange={(o) => setOpenMenu(o ? s.name : null)}
          onChange={(v) => setValues({ [s.name]: v })}
        />
      ))}

      {dateRange && (
        <DateMenu
          label={dateRange.label}
          from={from}
          to={to}
          open={openMenu === "__date"}
          onOpenChange={(o) => setOpenMenu(o ? "__date" : null)}
          onChange={(f, t) => setValues({ from: f, to: t })}
        />
      )}

      {(active || text) && (
        <button
          type="button"
          onClick={clearAll}
          className="ml-auto flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
        >
          <X className="h-3.5 w-3.5" /> Temizle
        </button>
      )}
    </div>
  );
}

const CHIP =
  "flex h-9 max-w-[16rem] items-center gap-1.5 rounded-lg px-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40";
const CHIP_OFF =
  "text-[var(--color-text-secondary)] hover:bg-[var(--color-input)] hover:text-[var(--color-text-primary)]";
const CHIP_ON =
  "bg-sky-500/10 font-medium text-sky-700 hover:bg-sky-500/15 dark:bg-sky-400/10 dark:text-sky-300 dark:hover:bg-sky-400/15";
const POPOVER =
  "absolute left-0 top-[calc(100%+6px)] z-30 min-w-[13rem] overflow-hidden rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-1 shadow-[var(--shadow-elevated)] dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]";
const ITEM =
  "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-input)] focus-visible:bg-[var(--color-input)] outline-none";

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function ClearDot({ onClear, label }: { onClear: () => void; label: string }) {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={`${label} süzgecini kaldır`}
      onClick={(e) => {
        e.stopPropagation();
        onClear();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onClear();
        }
      }}
      className="-mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md opacity-70 hover:bg-sky-500/20 hover:opacity-100"
    >
      <X className="h-3 w-3" />
    </span>
  );
}

function SelectMenu({
  select,
  value,
  open,
  onOpenChange,
  onChange,
}: {
  select: FilterSelect;
  value: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (value: string) => void;
}) {
  const ref = useDismiss(open, () => onOpenChange(false));
  const [find, setFind] = useState("");
  const selected = select.options.find((o) => o.value === value);
  const searchable = select.options.length > 7;
  const shown = useMemo(() => {
    const f = foldText(find.trim());
    return f ? select.options.filter((o) => foldText(o.label).includes(f)) : select.options;
  }, [find, select.options]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setFind("");
          onOpenChange(!open);
        }}
        className={`${CHIP} ${selected ? CHIP_ON : CHIP_OFF}`}
      >
        <span className="truncate">
          {selected ? (
            <>
              <span className="font-normal opacity-70">{select.label}:</span> {selected.label}
            </>
          ) : (
            select.label
          )}
        </span>
        {selected ? (
          <ClearDot label={select.label} onClear={() => onChange("")} />
        ) : (
          <ChevronDown className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} />
        )}
      </button>

      {open && (
        <div className={POPOVER} role="listbox" aria-label={select.label}>
          {searchable && (
            <div className="relative mb-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-placeholder)]" />
              <input
                autoFocus
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder={`${select.label} ara…`}
                className="h-8 w-full rounded-lg bg-[var(--color-input)] pl-8 pr-2 text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-placeholder)]"
              />
            </div>
          )}
          <div className="max-h-64 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                onChange("");
                onOpenChange(false);
              }}
              className={`${ITEM} text-[var(--color-text-muted)]`}
            >
              Tümü
              {!value && <Check className="h-4 w-4 text-sky-500" />}
            </button>
            {shown.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  onOpenChange(false);
                }}
                className={ITEM}
              >
                <span className="truncate">{o.label}</span>
                {o.value === value && <Check className="h-4 w-4 shrink-0 text-sky-500" />}
              </button>
            ))}
            {shown.length === 0 && (
              <p className="px-2.5 py-2 text-xs text-[var(--color-text-muted)]">Eşleşen yok.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function iso(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtTr(s: string) {
  const [y, m, d] = s.split("-");
  return d && m && y ? `${d}.${m}.${y}` : s;
}

function presets(): { label: string; from: string; to: string }[] {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  const y = t.getFullYear();
  const m = t.getMonth();
  const day = (offset: number) => new Date(y, m, t.getDate() + offset);
  const monday = day(-((t.getDay() + 6) % 7));
  return [
    { label: "Bugün", from: iso(t), to: iso(t) },
    { label: "Dün", from: iso(day(-1)), to: iso(day(-1)) },
    { label: "Bu hafta", from: iso(monday), to: iso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)) },
    { label: "Bu ay", from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) },
    { label: "Geçen ay", from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) },
    { label: "Son 30 gün", from: iso(day(-29)), to: iso(t) },
    { label: "Son 3 ay", from: iso(new Date(y, m - 3, Math.min(t.getDate(), new Date(y, m - 2, 0).getDate()))), to: iso(t) },
    { label: "Bu yıl", from: iso(new Date(y, 0, 1)), to: iso(new Date(y, 11, 31)) },
    { label: "Geçen yıl", from: iso(new Date(y - 1, 0, 1)), to: iso(new Date(y - 1, 11, 31)) },
  ];
}

export function DateMenu({
  label,
  from,
  to,
  open,
  onOpenChange,
  onChange,
}: {
  label: string;
  from: string;
  to: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (from: string, to: string) => void;
}) {
  const ref = useDismiss(open, () => onOpenChange(false));
  const list = presets();
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);
  const preset = list.find((p) => p.from === from && p.to === to);
  const on = Boolean(from || to);
  const summary = preset
    ? preset.label
    : from && to
      ? `${fmtTr(from)} – ${fmtTr(to)}`
      : from
        ? `${fmtTr(from)} sonrası`
        : to
          ? `${fmtTr(to)} öncesi`
          : "";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setCustomFrom(from);
          setCustomTo(to);
          onOpenChange(!open);
        }}
        className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
      >
        <CalendarDays className="h-4 w-4 shrink-0 opacity-70" />
        <span className="truncate">
          {on ? (
            <>
              <span className="font-normal opacity-70">{label}:</span> {summary}
            </>
          ) : (
            label
          )}
        </span>
        {on ? (
          <ClearDot label={label} onClear={() => onChange("", "")} />
        ) : (
          <ChevronDown className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} />
        )}
      </button>

      {open && (
        <div className={`${POPOVER} !left-auto right-0 w-64`} role="dialog" aria-label={label}>
          <div className="grid grid-cols-2 gap-0.5">
            {list.map((p) => {
              const isOn = p.from === from && p.to === to;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    onChange(p.from, p.to);
                    onOpenChange(false);
                  }}
                  className={`${ITEM} ${isOn ? "!bg-sky-500/10 font-medium !text-sky-700 dark:!text-sky-300" : ""}`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="mt-1 border-t border-[var(--color-panel-border)] px-1.5 pb-1 pt-2">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">Özel aralık</p>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label={`${label} başlangıç`}
                className="h-8 min-w-0 flex-1 rounded-lg bg-[var(--color-input)] px-2 text-xs text-[var(--color-text-primary)] outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              <span className="text-[var(--color-text-placeholder)]">–</span>
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label={`${label} bitiş`}
                className="h-8 min-w-0 flex-1 rounded-lg bg-[var(--color-input)] px-2 text-xs text-[var(--color-text-primary)] outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
            <button
              type="button"
              disabled={!customFrom && !customTo}
              onClick={() => {
                onChange(customFrom, customTo);
                onOpenChange(false);
              }}
              className="mt-2 h-8 w-full rounded-lg bg-sky-600 text-xs font-semibold text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Uygula
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
