"use client";

import { useCallback, useState, useTransition } from "react";
import { Upload, FileSpreadsheet } from "lucide-react";
import Modal from "@/components/Modal";
import {
  importInvoicesFromExcel,
  resolveOrphanWithExistingParty,
  resolveOrphanWithNewParty,
} from "./invoice-import-actions";
import type { OrphanInvoiceRow } from "@/lib/invoice-excel-import";
import { ERP_BTN_PRIMARY, ERP_BTN_SECONDARY, ERP_FIELD } from "@/lib/ui-classes";

type PartyOpt = { id: string; label: string; taxNumber: string | null };

export default function InvoiceImportPanel({
  customers,
  suppliers,
}: {
  customers: PartyOpt[];
  suppliers: PartyOpt[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [orphans, setOrphans] = useState<OrphanInvoiceRow[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [mode, setMode] = useState<"EXISTING" | "NEW">("NEW");
  const [partyType, setPartyType] = useState<"CUSTOMER" | "SUPPLIER">("SUPPLIER");
  const [partyId, setPartyId] = useState("");
  const [newName, setNewName] = useState("");

  const active = orphans[activeIdx] ?? null;

  const runImport = useCallback((file: File) => {
    setError(null);
    setSuccess(null);
    const fd = new FormData();
    fd.set("file", file);
    fd.set("source", "ISNET_EXCEL");
    startTransition(async () => {
      const res = await importInvoicesFromExcel(fd);
      if (!res.ok) {
        setError(res.error ?? "İçe aktarım başarısız.");
        return;
      }
      setSuccess(res.message ?? "Tamamlandı.");
      if (res.orphans && res.orphans.length > 0) {
        setOrphans(res.orphans);
        setActiveIdx(0);
        const first = res.orphans[0];
        setPartyType(first.invoiceType === "SATIS" ? "CUSTOMER" : "SUPPLIER");
        setNewName(first.companyNameHint ?? "");
        setPartyId("");
        setMode("NEW");
      } else {
        setOrphans([]);
      }
    });
  }, []);

  function onFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) runImport(f);
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) runImport(f);
  }

  function resolveCurrent() {
    if (!active) return;
    setError(null);
    startTransition(async () => {
      let res: { ok: boolean; error?: string };
      if (mode === "EXISTING") {
        if (!partyId) {
          setError("Mevcut cari seçin.");
          return;
        }
        res = await resolveOrphanWithExistingParty({
          orphan: active,
          partyType,
          partyId,
        });
      } else {
        res = await resolveOrphanWithNewParty({
          orphan: active,
          partyType,
          companyName: newName || active.companyNameHint || "Yeni Cari",
        });
      }
      if (!res.ok) {
        setError(res.error ?? "Eşleştirme başarısız.");
        return;
      }
      const next = orphans.filter((_, i) => i !== activeIdx);
      setOrphans(next);
      setActiveIdx(0);
      if (next[0]) {
        setPartyType(next[0].invoiceType === "SATIS" ? "CUSTOMER" : "SUPPLIER");
        setNewName(next[0].companyNameHint ?? "");
        setPartyId("");
      }
      setSuccess((s) => `${s ? s + " · " : ""}1 orphan çözüldü. Kalan: ${next.length}`);
    });
  }

  const partyList = partyType === "CUSTOMER" ? customers : suppliers;

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragOver
            ? "border-sky-500 bg-sky-50 dark:bg-sky-500/10"
            : "border-slate-200 bg-slate-50/50 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)]"
        }`}
      >
        <FileSpreadsheet className="mx-auto mb-3 h-10 w-10 text-sky-600 dark:text-sky-400" />
        <p className="mb-1 text-sm font-medium text-slate-800 dark:text-[var(--color-heading)]">
          İşNet / Luca fatura Excel dosyasını sürükleyip bırakın
        </p>
        <p className="mb-4 text-xs text-slate-500 dark:text-[var(--color-text-muted)]">
          GİB No, Tarih, Vade, VKN, Net, KDV sütunları tanınır
        </p>
        <label className={`${ERP_BTN_PRIMARY} inline-flex cursor-pointer gap-2 px-4 py-2`}>
          <Upload className="h-4 w-4" />
          {pending ? "Aktarılıyor…" : "Dosya Seç"}
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={onFileInput} disabled={pending} />
        </label>
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          {success}
        </p>
      )}

      <Modal
        isOpen={!!active}
        onClose={() => setOrphans([])}
        title={`Eşleşmeyen fatura (${activeIdx + 1}/${orphans.length})`}
        maxWidth="max-w-lg"
      >
        {active && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-500/10 dark:text-amber-300">
              <p className="font-mono font-semibold">{active.gibInvoiceNo}</p>
              <p className="mt-1 text-xs">
                VKN/TCKN: <strong>{active.taxNumber || "—"}</strong>
                {active.accountCode ? (
                  <> · Muhasebe kodu: <strong>{active.accountCode}</strong></>
                ) : null}
                {active.companyNameHint ? ` · ${active.companyNameHint}` : ""}
              </p>
              <p className="text-xs">
                {active.invoiceType} · Net {active.netTotal.toLocaleString("tr-TR")} + KDV{" "}
                {active.kdvAmount.toLocaleString("tr-TR")} ={" "}
                {active.totalAmount.toLocaleString("tr-TR")} {active.currency}
              </p>
            </div>

            <p className="text-slate-600 dark:text-[var(--color-text-muted)]">
              Bu faturanın VKN&apos;si sistemde yok. Yeni cari mi açalım, yoksa mevcut bir cariyi mi seçmek
              istersin?
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("NEW")}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                  mode === "NEW" ? "bg-sky-600 text-white" : "bg-slate-100 dark:bg-[var(--color-inset)]"
                }`}
              >
                Yeni cari aç
              </button>
              <button
                type="button"
                onClick={() => setMode("EXISTING")}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                  mode === "EXISTING" ? "bg-sky-600 text-white" : "bg-slate-100 dark:bg-[var(--color-inset)]"
                }`}
              >
                Mevcut cari seç
              </button>
            </div>

            <label className="block text-xs font-medium text-slate-500">
              Cari tipi
              <select
                value={partyType}
                onChange={(e) => {
                  setPartyType(e.target.value as "CUSTOMER" | "SUPPLIER");
                  setPartyId("");
                }}
                className={`mt-1 ${ERP_FIELD}`}
              >
                <option value="SUPPLIER">Tedarikçi (alış / fason)</option>
                <option value="CUSTOMER">Müşteri (satış)</option>
              </select>
            </label>

            {mode === "NEW" ? (
              <label className="block text-xs font-medium text-slate-500">
                Firma ünvanı
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={`mt-1 ${ERP_FIELD}`}
                  placeholder="Ünvan"
                />
              </label>
            ) : (
              <label className="block text-xs font-medium text-slate-500">
                Mevcut kayıt
                <select
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className={`mt-1 ${ERP_FIELD}`}
                >
                  <option value="">Seçin…</option>
                  {partyList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                      {p.taxNumber ? ` (${p.taxNumber})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOrphans([])} className={ERP_BTN_SECONDARY}>
                Sonra
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={resolveCurrent}
                className={`${ERP_BTN_PRIMARY} disabled:opacity-60`}
              >
                {pending ? "Kaydediliyor…" : "Kaydet ve devam"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
