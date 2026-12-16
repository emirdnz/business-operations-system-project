"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Trash2, AlertTriangle, Save } from "lucide-react";
import { createMuhasebeFisi } from "./actions";
import { VOUCHER_TYPES, type VoucherType } from "./voucher-constants";
import {
  cariPartyKey,
  parseCariPartyKey,
  type CariPartyOption,
} from "@/lib/quote-party";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD, ERP_FIELD_SM, ERP_TABLE_WRAP } from "@/lib/ui-classes";

type HesapOpt = { kodu: string; adi: string };

type Line = {
  id: string;
  accountCode: string;
  accountName: string;
  debit: string;
  credit: string;
  description: string;
};

function emptyLine(): Line {
  return {
    id: crypto.randomUUID(),
    accountCode: "",
    accountName: "",
    debit: "",
    credit: "",
    description: "",
  };
}

function todayInput() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseMoney(v: string): number {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export default function NewVoucherForm({
  hesaplar = [],
  parties = [],
  onCreated,
}: {
  hesaplar?: HesapOpt[];
  parties?: CariPartyOption[];
  onCreated?: () => void;
}) {
  const [date, setDate] = useState(todayInput());
  const [type, setType] = useState<VoucherType>("MAHSUP");
  const [partyKey, setPartyKey] = useState("");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine(), emptyLine()]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const totals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const l of lines) {
      debit += parseMoney(l.debit);
      credit += parseMoney(l.credit);
    }
    debit = Math.round(debit * 100) / 100;
    credit = Math.round(credit * 100) / 100;
    const balanced = Math.abs(debit - credit) < 0.009 && debit > 0;
    return { debit, credit, balanced, diff: Math.round((debit - credit) * 100) / 100 };
  }, [lines]);

  const invalidAccounts = useMemo(() => {
    const known = new Set(hesaplar.map((h) => h.kodu));
    const used = lines
      .filter((l) => l.accountCode.trim() && (parseMoney(l.debit) > 0 || parseMoney(l.credit) > 0))
      .map((l) => l.accountCode.trim())
      .filter((k) => !known.has(k));
    return [...new Set(used)];
  }, [lines, hesaplar]);

  function updateLine(id: string, patch: Partial<Line>) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        if (patch.accountCode !== undefined) {
          const kod = patch.accountCode.trim();
          next.accountName = hesaplar.find((x) => x.kodu === kod)?.adi ?? "";
        }
        return next;
      }),
    );
    setError(null);
    setSuccess(null);
  }

  function addLine() {
    setLines((prev) => [...prev, emptyLine()]);
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length <= 2 ? prev : prev.filter((l) => l.id !== id)));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!totals.balanced) {
      setError("Fiş bakiyesi eşit değil!");
      return;
    }
    const parsed = partyKey ? parseCariPartyKey(partyKey) : null;
    startTransition(async () => {
      setError(null);
      setSuccess(null);
      const res = await createMuhasebeFisi({
        date,
        type,
        description: description || undefined,
        partyType: parsed?.partyType ?? null,
        partyId: parsed?.id ?? null,
        lines: lines.map((l) => ({
          accountCode: l.accountCode,
          debit: parseMoney(l.debit),
          credit: parseMoney(l.credit),
          description: l.description || undefined,
        })),
      });
      if (!res.ok) {
        setError(res.error || "Kayıt başarısız.");
        return;
      }
      setSuccess(`Fiş kaydedildi: ${res.fisNo}`);
      setLines([emptyLine(), emptyLine()]);
      setDescription("");
      setPartyKey("");
      onCreated?.();
    });
  }

  const saveDisabled = !totals.balanced || pending || invalidAccounts.length > 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {hesaplar.length === 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Hesap planı boş. Fiş kesebilmek için önce{" "}
            <Link href="/modul/muhasebe/hesap-plani" className="font-medium underline underline-offset-2">
              Hesap Planı
            </Link>{" "}
            ekranından hesapları tanımlayın.
          </span>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">Fiş Tarihi</span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={ERP_FIELD}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">Fiş Tipi</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as VoucherType)}
            className={ERP_FIELD}
          >
            {VOUCHER_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
            Cari <span className="font-normal text-slate-400">(isteğe bağlı)</span>
          </span>
          <select value={partyKey} onChange={(e) => setPartyKey(e.target.value)} className={ERP_FIELD}>
            <option value="">Cari seçilmedi</option>
            {parties.map((p) => (
              <option key={cariPartyKey(p.partyType, p.id)} value={cariPartyKey(p.partyType, p.id)}>
                {p.partyType === "MUSTERI" ? "M" : "T"} · {p.code} — {p.companyName}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">Genel Açıklama</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Örn. Maaş tahakkuku / banka virmanı"
            className={ERP_FIELD}
          />
        </label>
      </div>

      <div className={ERP_TABLE_WRAP}>
        <table className="w-full min-w-[840px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600 dark:bg-white/5 dark:text-slate-300">
            <tr>
              <th className="p-2 font-medium w-[18%]">Hesap Kodu</th>
              <th className="p-2 font-medium w-[22%]">Hesap Adı</th>
              <th className="p-2 font-medium w-[12%] text-right">Borç (TL)</th>
              <th className="p-2 font-medium w-[12%] text-right">Alacak (TL)</th>
              <th className="p-2 font-medium">Açıklama</th>
              <th className="p-2 w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="p-2">
                  {hesaplar.length > 0 ? (
                    <input
                      list={`hesap-list-${l.id}`}
                      value={l.accountCode}
                      onChange={(e) => updateLine(l.id, { accountCode: e.target.value })}
                      placeholder="120.01.001"
                      className={ERP_FIELD_SM}
                      required
                    />
                  ) : (
                    <input
                      value={l.accountCode}
                      onChange={(e) => updateLine(l.id, { accountCode: e.target.value })}
                      placeholder="120.01.001"
                      className={ERP_FIELD_SM}
                      required
                    />
                  )}
                  {hesaplar.length > 0 && (
                    <datalist id={`hesap-list-${l.id}`}>
                      {hesaplar.map((h) => (
                        <option key={h.kodu} value={h.kodu}>
                          {h.adi}
                        </option>
                      ))}
                    </datalist>
                  )}
                </td>
                <td className="p-2">
                  {!l.accountCode.trim() ? (
                    <span className="text-xs text-slate-400 dark:text-slate-500">Hesap kodu girin</span>
                  ) : l.accountName ? (
                    <span className="block truncate text-slate-700 dark:text-slate-200" title={l.accountName}>
                      {l.accountName}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Hesap planında yok
                    </span>
                  )}
                </td>
                <td className="p-2">
                  <input
                    inputMode="decimal"
                    value={l.debit}
                    onChange={(e) => updateLine(l.id, { debit: e.target.value, credit: e.target.value ? "" : l.credit })}
                    placeholder="0,00"
                    className={`${ERP_FIELD_SM} text-right`}
                  />
                </td>
                <td className="p-2">
                  <input
                    inputMode="decimal"
                    value={l.credit}
                    onChange={(e) => updateLine(l.id, { credit: e.target.value, debit: e.target.value ? "" : l.debit })}
                    placeholder="0,00"
                    className={`${ERP_FIELD_SM} text-right`}
                  />
                </td>
                <td className="p-2">
                  <input
                    value={l.description}
                    onChange={(e) => updateLine(l.id, { description: e.target.value })}
                    placeholder="Satır açıklaması"
                    className={ERP_FIELD_SM}
                  />
                </td>
                <td className="p-2 text-center">
                  <button
                    type="button"
                    onClick={() => removeLine(l.id)}
                    disabled={lines.length <= 2}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/30"
                    title="Satır sil"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={addLine} className={`${ERP_BTN_SECONDARY} inline-flex items-center gap-1.5`}>
          <Plus className="h-4 w-4" />
          Yeni Satır Ekle
        </button>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-slate-500">Toplam Borç:</span>{" "}
            <strong className="tabular-nums text-slate-900 dark:text-zinc-100">
              {totals.debit.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺
            </strong>
          </div>
          <div>
            <span className="text-slate-500">Toplam Alacak:</span>{" "}
            <strong className="tabular-nums text-slate-900 dark:text-zinc-100">
              {totals.credit.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺
            </strong>
          </div>
          {!totals.balanced && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              Fiş bakiyesi eşit değil!
              {totals.diff !== 0 ? ` (Fark: ${totals.diff.toLocaleString("tr-TR", { minimumFractionDigits: 2 })})` : ""}
            </span>
          )}
          {invalidAccounts.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              Hesap planında yok: {invalidAccounts.join(", ")}
            </span>
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {success}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saveDisabled}
          className={`${ERP_BTN_PRIMARY} inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50`}
          title={
            !totals.balanced
              ? "Fiş bakiyesi eşit değil!"
              : invalidAccounts.length > 0
                ? `Hesap planında olmayan kod: ${invalidAccounts.join(", ")}`
                : undefined
          }
        >
          <Save className="h-4 w-4" />
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
    </form>
  );
}
