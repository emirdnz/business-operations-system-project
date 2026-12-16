"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Factory, Loader2, Search, User, X } from "lucide-react";
import Modal from "@/components/Modal";
import { useModalState } from "@/hooks/useModalState";
import { eslesmeAra, type EslesmeOzeti, type EslesmeSatiri, type EslesmeTuru } from "@/lib/stok-liste";
import { getMaterialMatches } from "../actions";

const SAYFA = 100;

const MUSTERI_CLS = "text-sky-700 dark:text-sky-300";
const TEDARIKCI_CLS = "text-violet-700 dark:text-violet-300";

export default function EslesenCariler({
  materialId,
  materialName,
  ozet,
  notes,
}: {
  materialId: string;
  materialName: string;
  ozet: EslesmeOzeti;
  notes?: string | null;
}) {
  const { openModal, modalProps, open } = useModalState();
  const toplam = ozet.musteri + ozet.tedarikci;

  if (toplam === 0) return <span className="text-slate-400 dark:text-zinc-500">—</span>;

  const kalan = toplam - ozet.ilk.length;

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        title="Eşleşen carileri göster"
        className="group flex max-w-[240px] flex-col items-start gap-0.5 rounded-lg px-2 py-1 text-left transition hover:bg-[var(--color-input)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40"
      >
        <span className="flex items-center gap-3 text-xs font-medium">
          {ozet.musteri > 0 && (
            <span className={`inline-flex items-center gap-1 ${MUSTERI_CLS}`}>
              <User className="h-3.5 w-3.5" />
              {`${ozet.musteri} müşteri`}
            </span>
          )}
          {ozet.tedarikci > 0 && (
            <span className={`inline-flex items-center gap-1 ${TEDARIKCI_CLS}`}>
              <Factory className="h-3.5 w-3.5" />
              {`${ozet.tedarikci} tedarikçi`}
            </span>
          )}
        </span>
        <span className="max-w-full truncate text-xs text-slate-500 group-hover:text-slate-700 dark:text-zinc-400 dark:group-hover:text-zinc-200">
          {ozet.ilk.join(", ")}
          {kalan > 0 && ` +${kalan}`}
        </span>
      </button>

      {open && (
        <Modal {...modalProps} title={`Eşleşen cariler · ${materialName}`} maxWidth="max-w-2xl">
          <Panel materialId={materialId} ozet={ozet} notes={notes} />
        </Modal>
      )}
    </>
  );
}

function Panel({ materialId, ozet, notes }: { materialId: string; ozet: EslesmeOzeti; notes?: string | null }) {
  const [satirlar, setSatirlar] = useState<EslesmeSatiri[] | null>(null);
  const [hata, setHata] = useState("");
  const [sekme, setSekme] = useState<EslesmeTuru>(ozet.musteri > 0 ? "MUSTERI" : "TEDARIKCI");
  const [ara, setAra] = useState("");
  const [adet, setAdet] = useState(SAYFA);

  useEffect(() => {
    let iptal = false;
    getMaterialMatches(materialId)
      .then((r) => {
        if (iptal) return;
        if (r.ok) setSatirlar(r.rows);
        else setHata(r.error);
      })
      .catch(() => !iptal && setHata("Eşleşen cariler yüklenemedi."));
    return () => {
      iptal = true;
    };
  }, [materialId]);

  const sekmedekiler = useMemo(() => (satirlar ?? []).filter((s) => s.tur === sekme), [satirlar, sekme]);
  const gorunen = useMemo(() => eslesmeAra(sekmedekiler, ara), [sekmedekiler, ara]);
  const sayi = (tur: EslesmeTuru) =>
    satirlar ? satirlar.filter((s) => s.tur === tur).length : tur === "MUSTERI" ? ozet.musteri : ozet.tedarikci;

  const sekmeCls = (aktif: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      aktif
        ? "bg-sky-500/10 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
        : "text-slate-500 hover:bg-[var(--color-input)] dark:text-zinc-400"
    }`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="tablist">
          <button type="button" role="tab" aria-selected={sekme === "MUSTERI"} onClick={() => { setSekme("MUSTERI"); setAdet(SAYFA); }} className={sekmeCls(sekme === "MUSTERI")}>
            {`Müşteri (${sayi("MUSTERI")})`}
          </button>
          <button type="button" role="tab" aria-selected={sekme === "TEDARIKCI"} onClick={() => { setSekme("TEDARIKCI"); setAdet(SAYFA); }} className={sekmeCls(sekme === "TEDARIKCI")}>
            {`Tedarikçi (${sayi("TEDARIKCI")})`}
          </button>
        </div>
        <label className="relative ml-auto flex h-9 min-w-[12rem] flex-1 items-center sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-[var(--color-text-placeholder)]" />
          <input
            autoFocus
            value={ara}
            onChange={(e) => { setAra(e.target.value); setAdet(SAYFA); }}
            placeholder="Cari adı veya ürün kodu…"
            aria-label="Ara"
            className="erp-field h-9 w-full rounded-lg pl-8 pr-8 text-sm outline-none"
          />
          {ara && (
            <button type="button" onClick={() => setAra("")} aria-label="Aramayı temizle" className="absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-text-placeholder)] hover:text-[var(--color-text-primary)]">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      </div>

      {hata ? (
        <p className="py-8 text-center text-sm text-rose-600 dark:text-rose-400">{hata}</p>
      ) : satirlar === null ? (
        <p className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Yükleniyor…
        </p>
      ) : gorunen.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-zinc-400">
          {ara ? "Aramaya uyan cari yok." : sekme === "MUSTERI" ? "Müşteri eşleşmesi yok." : "Tedarikçi eşleşmesi yok."}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-[var(--color-panel-border)] rounded-xl border border-[var(--color-panel-border)]">
            {gorunen.slice(0, adet).map((s) => (
              <li key={s.id}>
                <Link
                  href={`/modul/crm/${s.cariId}`}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm transition hover:bg-[var(--color-input)]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium text-slate-800 dark:text-zinc-100">{s.ad}</span>
                    {s.pasif && (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                        Pasif
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-sky-600 dark:text-sky-400">{s.kod}</span>
                </Link>
              </li>
            ))}
          </ul>
          {gorunen.length > adet && (
            <button
              type="button"
              onClick={() => setAdet((a) => a + SAYFA)}
              className="erp-btn-secondary mt-3 w-full px-4 py-2 text-sm"
            >
              {`Daha fazla göster (${gorunen.length - adet})`}
            </button>
          )}
        </>
      )}

      {notes && (
        <div className="mt-4 rounded-xl bg-[var(--color-input)] px-3 py-2.5 text-sm">
          <p className="mb-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">Not</p>
          <p className="whitespace-pre-line text-slate-700 dark:text-zinc-200">{notes}</p>
        </div>
      )}
    </div>
  );
}
