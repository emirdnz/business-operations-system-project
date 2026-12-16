"use client";

import { useState, useTransition, useMemo } from "react";
import { AlertTriangle, Trash2, Edit, Search } from "lucide-react";
import { Badge } from "@/components/Badge";
import { deleteCheckMovement, setCheckStatus, editCheckMovement } from "./actions";
import { sonrakiDurumlar } from "@/lib/cek-durum";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/ConfirmProvider";
import { useModalState } from "@/hooks/useModalState";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";
import { fmtMoney } from "@/lib/money";
import MoneyInput from "@/components/MoneyInput";
import CiroModal, { type AcikAlisFaturasi } from "./CiroModal";

function fmtDate(d: Date | string) {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(d));
}

function toDateInputValue(dateObj: Date | string | null | undefined) {
  if (!dateObj) return "";
  const d = new Date(dateObj);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export default function CheckListClient({
  movements,
  parties,
  alisFaturalari = [],
}: {
  movements: any[];
  parties: CariPartyOption[];
  alisFaturalari?: AcikAlisFaturasi[];
}) {
  const [ciroEvrak, setCiroEvrak] = useState<any>(null);
  const [search, setSearch] = useState("");
  const { openModal, isDirty, formProps, requestClose, closeAfterSave, modalProps } = useModalState();
  const [editingItem, setEditingItem] = useState<any>(null);
  
  const [pending, startTransition] = useTransition();

  function handleStatusClick(c: { id: string }, hedefDurum: string, ciro?: { supplierId: string; invoiceId: string }) {
    if (hedefDurum === "Ciro Edildi" && !ciro) {
      setCiroEvrak(c);
      return;
    }
    startTransition(async () => {
      const gonder = async (onay: boolean) => {
        const fd = new FormData();
        if (ciro) {
          fd.set("ciroSupplierId", ciro.supplierId);
          fd.set("ciroInvoiceId", ciro.invoiceId);
        }
        if (onay) fd.set("geriAlmaOnayi", "evet");
        return setCheckStatus(c.id, hedefDurum, fd);
      };
      const muhasebeUyar = (r: Awaited<ReturnType<typeof gonder>>) => {
        if (r?.ok && r.muhasebeUyarisi) showToast(`Muhasebe fişi kesilemedi: ${r.muhasebeUyarisi}`, "error");
      };
      const r = await gonder(false);
      if (r && !r.ok) {
        if (!r.error?.includes("onaylayın")) {
          showToast(r.error ?? "İşlem yapılamadı.", "error");
          return;
        }
        const onaylandi = await confirm({
          title: "Tahsilat geri alınsın mı?",
          message: r.error,
          confirmLabel: "Geri al",
          cancelLabel: "Vazgeç",
          tone: "danger",
        });
        if (!onaylandi) return;
        const r2 = await gonder(true);
        if (r2 && !r2.ok) showToast(r2.error ?? "İşlem yapılamadı.", "error");
        else muhasebeUyar(r2);
        return;
      }
      if (ciro) {
        setCiroEvrak(null);
        showToast("Ciro kaydedildi, tedarikçi borcundan düşüldü.", "success");
      }
      muhasebeUyar(r);
    });
  }

  function adimRengi(durum: string) {
    if (durum === "Tahsil Edildi" || durum === "Ödendi")
      return "border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/40 dark:text-emerald-400 dark:hover:bg-emerald-500/10";
    if (durum === "Karşılıksız")
      return "border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-400 dark:hover:bg-rose-500/10";
    if (durum === "Ciro Edildi")
      return "border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/40 dark:text-indigo-400 dark:hover:bg-indigo-500/10";
    return "border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800";
  }

  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [partyValue, setPartyValue] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [amountDisplay, setAmountDisplay] = useState("");

  const filteredMovements = useMemo(() => {
    if (!search.trim()) return movements;
    const lower = search.toLowerCase();
    return movements.filter(m => {
      const partyName = m.customer?.companyName || m.supplier?.companyName || "";
      const desc = m.description || "";
      const serial = m.serialNo || "";
      return (
        desc.toLowerCase().includes(lower) || 
        serial.toLowerCase().includes(lower) ||
        partyName.toLowerCase().includes(lower) ||
        m.amount.toString().includes(lower)
      );
    });
  }, [search, movements]);

  const handleEditClick = (c: any) => {
    setEditingItem(c);
    
    let initialParty = "";
    if (c.customerId) initialParty = `MÜŞTERİ_${c.customerId}`;
    else if (c.supplierId) initialParty = `TEDARİKÇİ_${c.supplierId}`;
    setPartyValue(initialParty);

    const amtStr = Number(c.amount).toString();
    setAmountRaw(amtStr);
    
    const val = amtStr.replace(".", ",");
    const parts = val.split(",");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    setAmountDisplay(parts.join(","));

    openModal();
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^0-9,]/g, "");
    
    const numericVal = val.replace(/,/g, "."); 
    setAmountRaw(numericVal);

    if (!val) {
      setAmountDisplay("");
      return;
    }

    const parts = val.split(",");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    setAmountDisplay(parts.join(","));
  };

  function handleEditSubmit(formData: FormData) {
    if (!editingItem) return;
    setError(null);
    startTransition(async () => {
      const res = await editCheckMovement(editingItem.id, formData);
      if (res?.ok) {
        closeAfterSave();
        setEditingItem(null);
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  async function handleDeleteClick(item: any) {
    const confirmed = await confirm({
      title: "Kayıt silinsin mi?",
      message: `${item.description || "Bu çek/senet kaydı"} silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: "Sil",
      cancelLabel: "Vazgeç",
      tone: "danger",
    });

    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteCheckMovement(item.id);
      if (res?.ok) {
        showToast("Kayıt başarıyla silindi.", "success");
      } else {
        showToast(res?.error ?? "Silme işlemi gerçekleştirilemedi.", "warning");
      }
    });
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between bg-white dark:bg-[var(--color-input)] p-3 rounded-xl border border-slate-200 dark:border-[var(--color-panel-border)] shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Keşideci, Seri No, Cari veya Tutar Ara..." 
            className="w-full bg-slate-50 dark:bg-[#27272a] border-none rounded-lg pl-9 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="text-xs text-slate-500">
          Toplam <strong>{filteredMovements.length}</strong> kayıt
        </div>
      </div>

      <div className="overflow-x-auto erp-card rounded-2xl">
        <table className="w-full min-w-[960px] border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-[#18181b] dark:text-zinc-400">
            <tr>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800">Tür</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800">Cari</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800">Banka / Keşideci</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800">Seri No</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800">Vade Tarihi</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800 text-right">Tutar</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800 text-center">Yön</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800 text-center">Durum</th>
              <th className="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-semibold dark:border-zinc-800 text-right">İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {filteredMovements.map((c) => {
              const amountNum = Number(c.amount) || 0;
              const isGelir = c.direction === "GELIR";
              const isCek = c.method === "CEK";
              
              let statusColor = "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
              if (c.category === "Portföyde") {
                statusColor = "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400";
              } else if (c.category === "Ciro Edildi") {
                statusColor = "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400";
              } else if (c.category === "Tahsil Edildi" || c.category === "Ödendi") {
                statusColor = "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400";
              } else if (c.category === "Beklemede") {
                statusColor = "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400";
              } else if (c.category === "Karşılıksız") {
                statusColor = "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400";
              }

              const ciro = c.category === "Ciro Edildi" ? c.cirolar?.[0] : null;
              const isOverdue = !c.settled && c.category !== "Ciro Edildi" && c.dueDate && new Date(c.dueDate) < new Date();
              const dateText = c.dueDate ? fmtDate(c.dueDate) : "—";
              const partyName = c.customer?.companyName || c.supplier?.companyName || "—";

              return (
                <tr key={c.id} className="group transition hover:bg-slate-50/50 dark:hover:bg-[#27272a]/50">
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 dark:border-zinc-800">
                    <Badge className={isCek ? "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400" : "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400"}>
                      {isCek ? "Çek" : "Senet"}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-slate-600 dark:text-zinc-400 dark:border-zinc-800 text-xs">
                    <span className="block max-w-[150px] truncate" title={partyName}>{partyName}</span>
                  </td>
                  <td className="border-b border-slate-100 px-3 py-3 font-medium text-slate-700 dark:text-zinc-200 dark:border-zinc-800">
                    <span className="line-clamp-2 max-w-[170px]" title={c.description ?? undefined}>{c.description}</span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 text-slate-600 dark:text-zinc-400 dark:border-zinc-800 font-mono text-xs">
                    {c.serialNo || "—"}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 dark:border-zinc-800 font-mono text-xs">
                    {isOverdue ? (
                      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold" title="Vadesi Geçti!">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {dateText}
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">{dateText}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 font-bold text-slate-800 dark:text-zinc-100 dark:border-zinc-800 text-right">
                    {fmtMoney(amountNum, c.currency || "TRY")}
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 dark:border-zinc-800 text-center">
                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${isGelir ? "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400" : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"}`}>
                      {isGelir ? "Alınan" : "Verilen"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 dark:border-zinc-800 text-center">
                    <div className="flex flex-col items-center gap-1.5">
                      <Badge className={statusColor}>{c.category || (isGelir ? "Portföyde" : "Beklemede")}</Badge>
                      {ciro && (
                        <span className="max-w-[190px] truncate text-[11px] text-slate-500 dark:text-zinc-400" title={ciro.supplier?.companyName}>
                          → {ciro.supplier?.companyName ?? "—"}
                          {ciro.invoice ? ` · ${ciro.invoice.invoiceNo}` : ""}
                        </span>
                      )}
                      <div className="flex w-[190px] flex-wrap justify-center gap-1">
                        {sonrakiDurumlar(c.direction, c.category).map((hedef) => (
                          <button
                            key={hedef}
                            type="button"
                            disabled={pending}
                            onClick={() => handleStatusClick(c, hedef)}
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition disabled:opacity-50 ${adimRengi(hedef)}`}
                            title={`Bu ${isCek ? "çeki" : "senedi"} "${hedef}" durumuna al`}
                          >
                            {hedef}
                          </button>
                        ))}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3 dark:border-zinc-800 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-100 sm:opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEditClick(c)}
                        className="rounded p-1.5 text-slate-400 hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/10 dark:hover:text-sky-400 transition"
                        title="Düzenle"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 transition"
                        title="Sil"
                        onClick={() => void handleDeleteClick(c)}
                        disabled={pending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredMovements.length === 0 && (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-400 dark:text-slate-500">
                  <div className="flex flex-col items-center gap-2">
                    <Search className="h-8 w-8 opacity-20" />
                    <span>Kayıt bulunamadı.</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <CiroModal
        key={ciroEvrak?.id ?? "yok"}
        evrak={ciroEvrak}
        parties={parties}
        faturalar={alisFaturalari}
        pending={pending}
        onClose={() => setCiroEvrak(null)}
        onOnay={(e, supplierId, invoiceId) => handleStatusClick(e, "Ciro Edildi", { supplierId, invoiceId })}
      />

      <Modal {...modalProps} title="Çek/Senet Düzenle">
        {(() => {
          if (!editingItem) return null;
          const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition dark:bg-[#27272a] dark:border-zinc-700 dark:text-zinc-100";
          return (
            <form action={handleEditSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" {...formProps}>
              <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 sm:col-span-2">
                İlgili Cari (Müşteri / Tedarikçi)
                <div className="mt-1">
                  <SearchableCariSelect
                    parties={parties}
                    value={partyValue}
                    onChange={(v) => setPartyValue(v)}
                    formBinding="legacy-tr"
                    allowEmpty
                    emptyLabel="— Cari Yok —"
                    inputClassName={inputCls}
                  />
                </div>
              </label>

              <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 sm:col-span-2">
                Keşideci & Banka Şubesi *
                <input name="description" required defaultValue={editingItem.description} className={`mt-1 ${inputCls}`} />
              </label>
              
              <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Seri No
                <input name="serialNo" defaultValue={editingItem.serialNo || ""} className={`mt-1 ${inputCls}`} />
              </label>
              
              <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Tutar *
                <input 
                  type="text"
                  required
                  className={`mt-1 ${inputCls}`} 
                  value={amountDisplay}
                  onChange={handleAmountChange}
                />
                <input type="hidden" name="amount" value={amountRaw} />
              </label>
              
              <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Vade Tarihi *
                <input name="dueDate" required type="date" defaultValue={toDateInputValue(editingItem.dueDate)} className={`mt-1 ${inputCls}`} />
              </label>

              {editingItem.currency && editingItem.currency !== "TRY" && (
                <label className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Kur (1 {editingItem.currency} = ? TL)
                  <MoneyInput
                    name="exchangeRate"
                    defaultValue={editingItem.exchangeRate}
                    className={`mt-1 ${inputCls}`}
                    placeholder="Muhasebe fişi için gerekli"
                    ariaLabel={`Kur: 1 ${editingItem.currency} kaç TL`}
                    maxVal={100000}
                  />
                </label>
              )}

              {error && <p className="sm:col-span-2 text-sm text-rose-600">{error}</p>}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-4">
                <button type="button" onClick={requestClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition">
                  Vazgeç
                </button>
                <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
                  {pending ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </>
  );
}
