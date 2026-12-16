"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CalendarPlus, Check, ChevronDown, Save } from "lucide-react";
import { addShift } from "./actions";
import { ERP_BTN_PRIMARY, ERP_FIELD } from "@/lib/ui-classes";
import { foldText } from "@/lib/list-search";
import AddShiftTemplateModal from "./AddShiftTemplateModal";

type Employee = { id: string; fullName: string; code?: string | null; title?: string | null };
type Machine = { id: string; name: string };
type ShiftTemplate = { id: string; name: string; code: string };

const LABEL = "mb-1 block text-xs font-medium text-[var(--color-text-muted)]";

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function PuantajForm({
  employees,
  machines,
  shiftTemplates,
}: {
  employees: Employee[];
  machines: Machine[];
  shiftTemplates: ShiftTemplate[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const pickerRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const noTemplates = shiftTemplates.length === 0;

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 3500);
    return () => clearTimeout(t);
  }, [saved]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);
    if (!employeeId) {
      setError("Personel seçin.");
      pickerRef.current?.focus();
      return;
    }
    const who = employees.find((x) => x.id === employeeId)?.fullName ?? "";
    startTransition(async () => {
      const res = await addShift(formData);
      if (res.ok) {
        setSaved(who);
        setEmployeeId("");
        if (noteRef.current) noteRef.current.value = "";
        router.refresh();
        pickerRef.current?.focus();
      } else {
        setError(res.error || "Kayıt başarısız.");
      }
    });
  }

  return (
    <div className="mb-6 rounded-2xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-heading)]">
          <CalendarPlus className="h-4 w-4 text-sky-500" /> Vardiya gir
        </h2>
        {!noTemplates && (
          <AddShiftTemplateModal
            label="Şablon ekle"
            triggerClassName="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-input)] hover:text-sky-600 dark:hover:text-sky-400"
          />
        )}
      </div>

      {noTemplates && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/50 bg-amber-50 px-3 py-2 dark:border-amber-500/20 dark:bg-amber-500/10">
          <p className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Önce bir vardiya şablonu ekleyin (örn. Gündüz, Gece).
          </p>
          <AddShiftTemplateModal
            label="Şablon ekle"
            triggerClassName="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/25 dark:text-amber-200"
          />
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <input type="hidden" name="employeeId" value={employeeId} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_0.9fr_1fr]">
          <div>
            <span className={LABEL}>Personel</span>
            <EmployeePicker inputRef={pickerRef} employees={employees} value={employeeId} onChange={setEmployeeId} />
          </div>

          <label>
            <span className={LABEL}>Vardiya</span>
            <select required name="shiftTemplateId" disabled={noTemplates} className={ERP_FIELD}>
              <option value="">{noTemplates ? "Önce şablon ekleyin" : "Seçin"}</option>
              {shiftTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className={LABEL}>Tarih</span>
            <input required type="date" name="date" defaultValue={localToday()} className={ERP_FIELD} />
          </label>

          <label>
            <span className={LABEL}>
              Makine <span className="font-normal opacity-70">· isteğe bağlı</span>
            </span>
            <select name="machineId" className={ERP_FIELD}>
              <option value="">Seçilmedi</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            ref={noteRef}
            name="note"
            placeholder="Not (isteğe bağlı)"
            aria-label="Not"
            className={`${ERP_FIELD} sm:flex-1`}
          />
          <button
            type="submit"
            disabled={pending || noTemplates}
            className={`${ERP_BTN_PRIMARY} inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 px-5 disabled:opacity-50 sm:w-40`}
          >
            <Save className="h-4 w-4" />
            {pending ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>

        {(error || saved) && (
          <p
            role="status"
            className={`mt-2 flex items-center gap-1.5 text-sm ${
              error ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {error ? <AlertCircle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {error ?? `Kaydedildi${saved ? `: ${saved}` : ""} — sıradaki personeli seçebilirsiniz.`}
          </p>
        )}
      </form>
    </div>
  );
}

function EmployeePicker({
  employees,
  value,
  onChange,
  inputRef,
}: {
  employees: Employee[];
  value: string;
  onChange: (id: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = employees.find((e) => e.id === value);

  const list = useMemo(() => {
    const f = foldText(query.trim());
    const all = f
      ? employees.filter((e) => foldText(`${e.fullName} ${e.code ?? ""} ${e.title ?? ""}`).includes(f))
      : employees;
    return all.slice(0, 50);
  }, [query, employees]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function pick(e: Employee) {
    onChange(e.id);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={boxRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={open ? query : selected?.fullName ?? ""}
        placeholder={selected ? selected.fullName : "Ad ya da kod yazın…"}
        onFocus={() => {
          setQuery("");
          setHi(0);
          setOpen(true);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setHi(0);
          setOpen(true);
          if (value) onChange("");
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setHi((h) => Math.min(h + 1, list.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (list[hi]) pick(list[hi]);
          } else if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "Tab") {
            if (open && query && list[hi]) pick(list[hi]);
            else setOpen(false);
          }
        }}
        className={`${ERP_FIELD} pr-8`}
      />
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-placeholder)]" />

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-64 overflow-y-auto rounded-xl border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-1 shadow-[var(--shadow-elevated)] dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
        >
          {list.map((e, i) => (
            <li key={e.id} role="option" aria-selected={e.id === value}>
              <button
                type="button"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => pick(e)}
                onMouseEnter={() => setHi(i)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm text-[var(--color-text-primary)] ${
                  i === hi ? "bg-[var(--color-input)]" : ""
                }`}
              >
                <span className="truncate">
                  {e.fullName}
                  {e.title && <span className="ml-1.5 text-xs text-[var(--color-text-muted)]">{e.title}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {e.code && <span className="font-mono text-[11px] text-[var(--color-text-placeholder)]">{e.code}</span>}
                  {e.id === value && <Check className="h-4 w-4 text-sky-500" />}
                </span>
              </button>
            </li>
          ))}
          {list.length === 0 && (
            <li className="px-2.5 py-2 text-xs text-[var(--color-text-muted)]">
              {employees.length === 0 ? "Aktif personel yok." : "Eşleşen personel yok."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
