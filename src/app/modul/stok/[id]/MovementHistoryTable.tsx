"use client";

import { useState } from "react";
import { Badge } from "@/components/Badge";
import { DateMenu } from "@/components/ListFilter";
import { movementType } from "@/lib/constants";
import { ERP_HEADING, ERP_MUTED, ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export type MovementHistoryRow = {
  id: string;
  date: string;
  type: string;
  quantity: number;
  unit: string;
  balance: number;
  lotNo: string | null;
  unitPrice: number | null;
  party: string | null;
  orderNo: string | null;
  note: string | null;
  actor: string | null;
};

type TypeFilter = "TUM" | "GIRIS" | "CIKIS";

const TZ = "Europe/Istanbul";
const fmtDate = (s: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(s));
const fmtNum = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
const fmtMoney = (n: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(n);

const SEGMENTS: { value: TypeFilter; label: string }[] = [
  { value: "TUM", label: "Tümü" },
  { value: "GIRIS", label: "Giriş" },
  { value: "CIKIS", label: "Çıkış" },
];

export default function MovementHistoryTable({ rows }: { rows: MovementHistoryRow[] }) {
  const [type, setType] = useState<TypeFilter>("TUM");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dateOpen, setDateOpen] = useState(false);

  const start = from ? new Date(`${from}T00:00:00`) : null;
  const end = to ? new Date(`${to}T23:59:59.999`) : null;
  const filtered = rows.filter((r) => {
    if (type !== "TUM" && r.type !== type) return false;
    const d = new Date(r.date);
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
  const filterOn = type !== "TUM" || Boolean(from || to);

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className={`flex items-center gap-2 text-base font-semibold ${ERP_HEADING}`}>
          Hareket geçmişi
          <span className="rounded-full bg-[var(--color-input)] px-2 py-0.5 text-xs font-medium tabular-nums text-[var(--color-text-secondary)]">
            {filterOn ? `${filtered.length} / ${rows.length}` : rows.length}
          </span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Hareket tipi" className="flex rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-0.5">
            {SEGMENTS.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={type === s.value}
                onClick={() => setType(s.value)}
                className={`h-8 rounded-md px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 ${
                  type === s.value
                    ? "bg-sky-500/10 font-medium text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="rounded-lg border border-[var(--color-panel-border)] bg-[var(--color-panel)] p-0.5">
            <DateMenu
              label="Tarih"
              from={from}
              to={to}
              open={dateOpen}
              onOpenChange={setDateOpen}
              onChange={(f, t) => {
                setFrom(f);
                setTo(t);
              }}
            />
          </div>
        </div>
      </div>

      <div className={ERP_TABLE_WRAP}>
        <table className={`${ERP_TABLE} min-w-[880px]`}>
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Tip</th>
              <th className="text-right">Miktar</th>
              <th className="text-right">Bakiye</th>
              <th>Cari / Sipariş</th>
              <th className="text-right">Birim fiyat</th>
              <th>Lot</th>
              <th>Yapan</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const t = movementType(r.type);
              const isIn = r.type === "GIRIS";
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap tabular-nums">{fmtDate(r.date)}</td>
                  <td>
                    <Badge className={t.badge}>{t.label}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    <span className={`font-semibold ${isIn ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                      {isIn ? "+" : "−"}
                      {fmtNum(r.quantity)} {r.unit}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    <span className={`font-medium ${ERP_HEADING}`}>
                      {fmtNum(r.balance)} {r.unit}
                    </span>
                  </td>
                  <td className="max-w-[18rem]">
                    <span className={`block truncate ${ERP_HEADING}`} title={r.party ?? undefined}>
                      {r.party ?? "—"}
                    </span>
                    {(r.orderNo || r.note) && (
                      <span className={`block truncate text-xs ${ERP_MUTED}`} title={r.note ?? undefined}>
                        {[r.orderNo, r.note].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    {r.unitPrice != null && r.unitPrice > 0 ? fmtMoney(r.unitPrice) : "—"}
                  </td>
                  <td className="font-mono text-xs">{r.lotNo ?? "—"}</td>
                  <td className="whitespace-nowrap">{r.actor ?? "—"}</td>
                </tr>
              );
            })}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-14 text-center">
                  {rows.length === 0 ? (
                    <span className={ERP_MUTED}>
                      Bu malzemenin henüz hareketi yok. Giriş ya da çıkış için yukarıdaki <strong>Stok Hareketi</strong> düğmesini kullanın.
                    </span>
                  ) : (
                    <span className={ERP_MUTED}>
                      Seçilen süzgece uyan hareket yok.{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setType("TUM");
                          setFrom("");
                          setTo("");
                        }}
                        className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                      >
                        Süzgeci temizle
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
