"use client";

import { Plus, X } from "lucide-react";
import { ERP_FIELD } from "@/lib/ui-classes";

export type DealContactValue = {
  customerContactId?: string;
  freeTextName?: string;
  isPrimary: boolean;
};

export type DealContactOption = { id: string; name: string; title: string | null; isDefault: boolean };

const CUSTOM_VALUE = "__custom__";

function contactLabel(c: DealContactOption): string {
  return c.title ? `${c.name} (${c.title})` : c.name;
}

export default function DealContactsPicker({
  contacts,
  value,
  onChange,
}: {
  contacts: DealContactOption[];
  value: DealContactValue[];
  onChange: (next: DealContactValue[]) => void;
}) {
  const primary = value.find((v) => v.isPrimary) ?? null;
  const additional = value.filter((v) => !v.isPrimary);
  const primaryIsCustom = !!primary && !primary.customerContactId;
  const additionalContactIds = new Set(
    additional.filter((a) => a.customerContactId).map((a) => a.customerContactId),
  );

  function setPrimary(next: DealContactValue | null) {
    onChange(next ? [next, ...additional] : additional);
  }

  function toggleAdditional(contact: DealContactOption, checked: boolean) {
    const withoutContact = additional.filter((a) => a.customerContactId !== contact.id);
    const next = checked
      ? [...withoutContact, { customerContactId: contact.id, isPrimary: false }]
      : withoutContact;
    onChange(primary ? [primary, ...next] : next);
  }

  function addFreeTextAdditional() {
    const next = [...additional, { freeTextName: "", isPrimary: false }];
    onChange(primary ? [primary, ...next] : next);
  }

  function updateFreeTextAdditional(index: number, name: string) {
    const next = additional.map((a, i) => (i === index ? { ...a, freeTextName: name } : a));
    onChange(primary ? [primary, ...next] : next);
  }

  function removeAdditional(index: number) {
    const next = additional.filter((_, i) => i !== index);
    onChange(primary ? [primary, ...next] : next);
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-col gap-1.5">
        Yetkili Kişi
        <select
          value={primaryIsCustom ? CUSTOM_VALUE : primary?.customerContactId ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "") setPrimary(null);
            else if (v === CUSTOM_VALUE) setPrimary({ freeTextName: "", isPrimary: true });
            else setPrimary({ customerContactId: v, isPrimary: true });
          }}
          className={`mt-1 ${ERP_FIELD}`}
        >
          <option value="">Seçin (Opsiyonel)</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {contactLabel(c)}
            </option>
          ))}
          <option value={CUSTOM_VALUE}>Listede yok, elle yaz…</option>
        </select>
        {primaryIsCustom && (
          <input
            value={primary?.freeTextName ?? ""}
            onChange={(e) => setPrimary({ freeTextName: e.target.value, isPrimary: true })}
            placeholder="Yetkili adı"
            className={`mt-1 ${ERP_FIELD}`}
          />
        )}
      </label>

      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-col gap-1.5">
        Ayrıca Bilgilendirilecekler
        <div className="mt-1 flex flex-col gap-1.5 rounded-lg border border-slate-200 p-2.5 dark:border-white/10">
          {contacts
            .filter((c) => c.id !== primary?.customerContactId)
            .map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={additionalContactIds.has(c.id)}
                  onChange={(e) => toggleAdditional(c, e.target.checked)}
                />
                {contactLabel(c)}
              </label>
            ))}
          {additional.map((a, index) =>
            a.customerContactId ? null : (
              <div key={index} className="flex items-center gap-1.5">
                <input
                  value={a.freeTextName ?? ""}
                  onChange={(e) => updateFreeTextAdditional(index, e.target.value)}
                  placeholder="İsim yazın"
                  className={`${ERP_FIELD} py-1`}
                />
                <button
                  type="button"
                  onClick={() => removeAdditional(index)}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ),
          )}
          <button
            type="button"
            onClick={addFreeTextAdditional}
            className="mt-1 inline-flex w-fit items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700"
          >
            <Plus className="h-3.5 w-3.5" /> Listede olmayan biri ekle
          </button>
        </div>
      </div>
    </div>
  );
}
