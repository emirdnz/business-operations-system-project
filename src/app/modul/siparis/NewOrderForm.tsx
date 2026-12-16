"use client";

import React, { useState, useTransition, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Plus, X, Trash2, FileUp } from "lucide-react";
import {
  ORDER_STATUS,
  ORDER_SOURCE,
  ORDER_PRIORITY,
  CURRENCIES,
} from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { formatAutoStockToastMessage } from "@/lib/product-stock";
import { createOrder } from "./actions";
import QuickProductStockButton, { type ProductStockOption } from "./QuickProductStockButton";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import StockCombobox, { resolvePartyProductCode, type CustomerPartOption } from "@/components/StockCombobox";
import type { SearchableProduct } from "@/components/SearchableProductInput";
import { type CariPartyOption, cariPartyKey } from "@/lib/quote-party";
import { useFormDraft } from "@/hooks/useFormDraft";
import { FormDraftBanner, FormDraftHint } from "@/components/FormDraftBanner";
import DealContactsPicker, { type DealContactValue } from "@/components/DealContactsPicker";
import { MATERIAL_TYPES } from "@/lib/quote-calc";
import { clampNumberInput } from "@/lib/auto-format";
import FixedDecimalInput from "@/components/FixedDecimalInput";
import NoteTagsInput from "@/components/NoteTagsInput";

type OrderItemInput = {
  id: string;
  lineNo?: number;
  description: string;
  productCode: string;
  partyProductCode?: string;
  materialType: string;
  materialId: string;
  quantity: number;
  unitPrice: number;
  partLength?: number;
  processingTime?: number;
  materialChart?: number;
};

const emptyItem = (): OrderItemInput => ({
  id: crypto.randomUUID(),
  lineNo: 10,
  description: "",
  productCode: "",
  partyProductCode: "",
  materialType: "OTOMAT",
  materialId: "",
  quantity: 1,
  unitPrice: 0,
});

const EMPTY_FIELDS = {
  currency: "TRY",
  dueDate: "",
  leadTimeDays: "",
  status: "ALINDI",
  source: "MANUEL",
  priority: "NORMAL",
  notes: "",
};

const readOnlyCls =
  "w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 outline-none dark:border-[var(--color-panel-border)] dark:bg-white/5 dark:text-zinc-300";

export default function NewOrderForm({
  parties,
  productStocks,
  customerParts = [],
}: {
  parties: CariPartyOption[];
  productStocks: ProductStockOption[];
  customerParts?: CustomerPartOption[];
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [partyKey, setPartyKey] = useState("");
  const [selectedParty, setSelectedParty] = useState<CariPartyOption | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<OrderItemInput[]>([emptyItem()]);
  const [dealContacts, setDealContacts] = useState<DealContactValue[]>([]);
  const [f, setF] = useState(EMPTY_FIELDS);
  const [noteTags, setNoteTags] = useState<string[]>([]);
  const setField = (k: keyof typeof EMPTY_FIELDS, val: string) => setF((p) => ({ ...p, [k]: val }));

  function resetForm() {
    setPartyKey("");
    setSelectedParty(null);
    setAttachmentName(null);
    setItems([emptyItem()]);
    setDealContacts([]);
    setExpandedRows([]);
    setF(EMPTY_FIELDS);
    setNoteTags([]);
    setError(null);
  }

  const blankItem = JSON.stringify({ ...emptyItem(), id: "" });
  const pristine =
    !partyKey &&
    dealContacts.length === 0 &&
    noteTags.length === 0 &&
    JSON.stringify(f) === JSON.stringify(EMPTY_FIELDS) &&
    items.length === 1 &&
    JSON.stringify({ ...items[0], id: "" }) === blankItem;
  const draft = useFormDraft({
    kind: "siparis",
    open,
    setOpen,
    body: pristine ? null : { title: selectedParty?.companyName ?? "", values: { partyKey, items, dealContacts, f, noteTags } },
    onRestore: (d) => {
      const val = d.values as { partyKey?: string; items?: OrderItemInput[]; dealContacts?: DealContactValue[]; f?: typeof EMPTY_FIELDS; noteTags?: string[] };
      const key = val.partyKey ?? "";
      setPartyKey(key);
      setSelectedParty(parties.find((p) => cariPartyKey(p.partyType, p.id) === key) ?? null);
      setItems(val.items && val.items.length > 0 ? val.items : [emptyItem()]);
      setDealContacts(val.dealContacts ?? []);
      setF({ ...EMPTY_FIELDS, ...(val.f ?? {}) });
      setNoteTags(val.noteTags ?? []);
      setAttachmentName(null);
      setExpandedRows([]);
    },
  });

  const closeForm = () => {
    draft.close();
    setOpen(false);
    resetForm();
  };

  const discardDraft = async () => {
    if (await draft.discard()) {
      setOpen(false);
      resetForm();
    }
  };
  const [stockOptions, setStockOptions] = useState<ProductStockOption[]>(productStocks);

  useEffect(() => {
    setStockOptions(productStocks);
  }, [productStocks]);

  const selected = selectedParty;
  const customerId = selectedParty?.id ?? null;

  const productsForSelect: SearchableProduct[] = stockOptions.map((s) => ({
    id: s.id,
    code: s.code || "",
    name: s.name || s.label,
    unit: s.unit,
    currentStock: s.currentStock,
    partyProductCode: s.partyProductCode,
    rawMaterial: s.rawMaterial,
  }));

  function applyStock(rowId: string, stock: SearchableProduct) {
    const mt = MATERIAL_TYPES.some((m) => m.value === stock.rawMaterial)
      ? stock.rawMaterial!
      : undefined;
    const partyCode = resolvePartyProductCode(
      stock.id,
      customerId,
      stock.partyProductCode,
      customerParts,
    );
    setItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              materialId: stock.id,
              description: stock.name,
              productCode: stock.code,
              partyProductCode: partyCode,
              ...(mt ? { materialType: mt } : {}),
            }
          : row,
      ),
    );
  }

  function clearStock(rowId: string) {
    setItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? { ...row, materialId: "", description: "", productCode: "", partyProductCode: "" }
          : row,
      ),
    );
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    if (!partyKey) {
      setError("Cari (müşteri / tedarikçi) seçilmelidir.");
      return;
    }
    startTransition(async () => {
      const res = await createOrder(formData);
      if (res && res.ok) {
        draft.clear();
        setOpen(false);
        resetForm();
        showToast(`Sipariş oluşturuldu: ${(res as any).orderNo}`, "success");
        const stockMsg = formatAutoStockToastMessage((res as any).autoStockCards ?? []);
        if (stockMsg) showToast(stockMsg, "info");
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  const addItem = () => {
    const lastLineNo = items.length > 0 ? (items[items.length - 1].lineNo || 0) : 0;
    const newId = crypto.randomUUID();
    setItems([...items, { ...emptyItem(), id: newId, lineNo: lastLineNo + 10, partLength: 0, processingTime: 0, materialChart: 0 }]);
    setExpandedRows(prev => [...prev, newId]);
  };
  const removeItem = (id: string) => {
    if (items.length > 1) setItems(items.filter((it) => it.id !== id));
  };
  const updateItem = (id: string, field: keyof OrderItemInput, val: any) => {
    setItems(items.map((it) => (it.id === id ? { ...it, [field]: val } : it)));
  };

  const [expandedRows, setExpandedRows] = useState<string[]>([]);
  const toggleRow = (id: string) => setExpandedRows(prev => prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]);

  const inputCls =
    "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-500/20";

  return (
    <>
      {!open && (
        <button
          onClick={() => {
            resetForm();
            draft.startNew();
            setOpen(true);
          }}
          className="erp-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Yeni Sipariş
        </button>
      )}

      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm dark:bg-black/65" onClick={closeForm} />
          <div className="relative w-[98vw] max-w-[1800px] max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:shadow-none dark:border-zinc-800 dark:bg-zinc-950" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-[var(--color-heading)]">Yeni Sipariş</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Yeni bir sipariş formu doldurun.</p>
              </div>
              <button
                onClick={closeForm}
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

      <form action={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <input type="hidden" name="items" value={JSON.stringify(items)} />
        <input type="hidden" name="dealContacts" value={JSON.stringify(dealContacts)} />
        <div className="sm:col-span-2 empty:hidden">
          <FormDraftBanner kind="siparis" info={draft.info} onDiscard={() => void discardDraft()} />
        </div>
        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Cari (Müşteri / Tedarikçi) *
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              value={partyKey}
              onChange={(key, party) => {
                setPartyKey(key);
                setSelectedParty(party);
                const def = party?.contacts?.find((c) => c.isDefault);
                setDealContacts(def ? [{ customerContactId: def.id, isPrimary: true }] : []);
              }}
              inputClassName={inputCls}
            />
          </div>
        </label>

        <div className="sm:col-span-2">
          <DealContactsPicker
            contacts={selected?.contacts ?? []}
            value={dealContacts}
            onChange={setDealContacts}
          />
        </div>

        <div className="sm:col-span-2 mt-2">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">Sipariş Kalemleri</h4>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.08]"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Kalem Ekle
            </button>
          </div>
          
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[var(--color-panel-border)] shadow-sm">
            <table className="w-full min-w-[1000px] table-fixed text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                <tr>
                  <th className="whitespace-nowrap w-12 p-3 text-center"></th>
                  <th className="whitespace-nowrap p-3 font-medium w-24">Kalem</th>
                  <th className="whitespace-nowrap p-3 font-medium w-[15%] min-w-[120px]">Stok Kodu</th>
                  <th className="whitespace-nowrap p-3 font-medium w-[15%] min-w-[120px]">{selectedParty?.partyType === "TEDARIKCI" ? "Tedarikçi Kodu" : "Müşteri Kodu"}</th>
                  <th className="whitespace-nowrap p-3 font-medium w-[30%] min-w-[200px]">Açıklama</th>
                  <th className="whitespace-nowrap p-3 font-medium min-w-[140px]">Malzeme Tipi</th>
                  <th className="whitespace-nowrap p-3 font-medium w-32">Miktar</th>
                  <th className="whitespace-nowrap p-3 font-medium w-28">Birim Fiyat</th>
                  <th className="whitespace-nowrap w-10 p-3 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {items.map((it, idx) => (
                  <React.Fragment key={it.id}>
                  <tr className="bg-white dark:bg-[var(--color-panel)] transition-colors hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap p-3 text-center">
                      <button type="button" onClick={() => toggleRow(it.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-600 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${expandedRows.includes(it.id) ? "rotate-90 text-sky-600" : ""}`}><polyline points="9 18 15 12 9 6"></polyline></svg>
                      </button>
                    </td>
                    <td className="whitespace-nowrap p-3 text-center">
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={it.lineNo || ""}
                        onChange={(e) => updateItem(it.id, "lineNo", Number(e.target.value))}
                        className={`${inputCls} !px-2 text-center font-mono`}
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <div className="flex min-w-[160px] flex-col gap-1.5">
                        <StockCombobox
                          products={productsForSelect}
                          selectedId={it.materialId || ""}
                          selectedCode={it.productCode || ""}
                          onSelect={(stock) => applyStock(it.id, stock)}
                          onClear={() => clearStock(it.id)}
                          inputClassName={inputCls}
                          customerParts={customerParts}
                          partyId={customerId}
                          required
                        />
                        <QuickProductStockButton
                          defaultName={it.description}
                          defaultProductCode={it.productCode}
                          defaultPartyProductCode={it.partyProductCode}
                          onCreated={(stock) => {
                            setStockOptions((prev) =>
                              prev.some((p) => p.id === stock.id) ? prev : [...prev, stock],
                            );
                            applyStock(it.id, {
                              id: stock.id,
                              code: stock.code || "",
                              name: stock.name || stock.label,
                              partyProductCode: stock.partyProductCode,
                              unit: stock.unit,
                              currentStock: stock.currentStock,
                              rawMaterial: stock.rawMaterial,
                            });
                          }}
                        />
                      </div>
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <input
                        value={it.partyProductCode || ""}
                        readOnly
                        tabIndex={-1}
                        placeholder={selectedParty?.partyType === "TEDARIKCI" ? "Tedarikçi Kodu" : "Müşteri Kodu"}
                        className={readOnlyCls}
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <input
                        value={it.description}
                        readOnly
                        tabIndex={-1}
                        placeholder="Stok seçince dolar"
                        className={readOnlyCls}
                        required
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <select
                        value={it.materialType || "OTOMAT"}
                        onChange={(e) => updateItem(it.id, "materialType", e.target.value)}
                        className={inputCls}
                      >
                        <option value="OTOMAT">Otomat Çeliği</option>
                        <option value="PASLANMAZ">Paslanmaz Çelik</option>
                        <option value="PIRINC">Pirinç</option>
                        <option value="ALUMINYUM">Alüminyum</option>
                        <option value="DERLIN">Derlin / Kestamid</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <input
                        type="number"
                        min="0.01"
                        max={1000000}
                        step="any"
                        value={it.quantity || ""}
                        onChange={(e) => { clampNumberInput(e, 1000000); updateItem(it.id, "quantity", Number(e.target.value)); }}
                        className={inputCls}
                        required
                      />
                    </td>
                    <td className="whitespace-nowrap p-3">
                      <input
                        type="number"
                        min="0"
                        max={999999999.99}
                        step="any"
                        value={it.unitPrice || ""}
                        onChange={(e) => { clampNumberInput(e, 999999999.99); updateItem(it.id, "unitPrice", Number(e.target.value)); }}
                        className={inputCls}
                        required
                      />
                    </td>
                    <td className="whitespace-nowrap p-3 text-center">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(it.id)}
                          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                  {expandedRows.includes(it.id) && (
                    <tr className="bg-slate-50/50 dark:bg-zinc-900/50 border-t-0">
                      <td colSpan={9} className="p-4 border-b border-slate-200 dark:border-[var(--color-panel-border)]">
                        <div className="bg-slate-100/70 dark:bg-zinc-900/50 p-4 rounded-xl border border-slate-300/60 dark:border-zinc-800 shadow-sm">
                          <h5 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            Mühendislik ve Ürün Detayları <span className="font-normal text-slate-400 lowercase">(tekliften alınan veriler)</span>
                          </h5>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 whitespace-normal">
                            <label className="text-xs font-medium text-slate-500">
                              Parça Boyu (mm)
                              <input type="number" step="any" min="0" max={10000} value={it.partLength || ""} onChange={(e) => { clampNumberInput(e, 10000); updateItem(it.id, "partLength", Number(e.target.value)); }} className={`mt-1 ${inputCls}`} placeholder="Örn: 25" />
                            </label>
                            <label className="text-xs font-medium text-slate-500">
                              İşleme Süresi (sn)
                              <input type="number" step="any" min="0" max={10000} value={it.processingTime || ""} onChange={(e) => { clampNumberInput(e, 10000); updateItem(it.id, "processingTime", Number(e.target.value)); }} className={`mt-1 ${inputCls}`} placeholder="Örn: 45" />
                            </label>
                            <label className="text-xs font-medium text-slate-500">
                              Malzeme Cetveli (kg/m)
                              <FixedDecimalInput decimals={3} maxVal={10000} value={it.materialChart} onChange={(n) => updateItem(it.id, "materialChart", n)} className={`mt-1 ${inputCls}`} />
                            </label>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <label className="text-xs font-medium text-slate-500">
          Para Birimi
          <select name="currency" value={f.currency} onChange={(e) => setField("currency", e.target.value)} className={`mt-1 ${inputCls}`}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Hedef Termin Tarihi
          <input name="dueDate" type="date" value={f.dueDate} onChange={(e) => setField("dueDate", e.target.value)} className={`mt-1 ${inputCls}`} />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Termin Süresi (Gün)
          <input name="leadTimeDays" type="number" min={0} max={3650} value={f.leadTimeDays} onChange={(e) => { clampNumberInput(e, 3650); setField("leadTimeDays", e.target.value); }} className={`mt-1 ${inputCls}`} placeholder="Örn: 30" />
        </label>

        <label className="text-xs font-medium text-slate-500">
          Durum
          <select name="status" value={f.status} onChange={(e) => setField("status", e.target.value)} className={`mt-1 ${inputCls}`}>
            {ORDER_STATUS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Kaynak
          <select name="source" value={f.source} onChange={(e) => setField("source", e.target.value)} className={`mt-1 ${inputCls}`}>
            {ORDER_SOURCE.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Öncelik
          <select name="priority" value={f.priority} onChange={(e) => setField("priority", e.target.value)} className={`mt-1 ${inputCls}`}>
            {ORDER_PRIORITY.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Notlar
          <input name="notes" maxLength={500} value={f.notes} onChange={(e) => setField("notes", e.target.value)} className={`mt-1 ${inputCls}`} />
        </label>

        <div className="sm:col-span-2 text-xs font-medium text-slate-500">
          Not Etiketleri
          <input type="hidden" name="noteTagsJson" value={JSON.stringify(noteTags)} />
          <div className="mt-1">
            <NoteTagsInput value={noteTags} onChange={setNoteTags} inputCls={inputCls} />
          </div>
        </div>

        <div className="sm:col-span-2 text-xs font-medium text-slate-500 flex flex-col justify-end">
          <span>Sipariş Dosyası (PDF/PNG/JPG)</span>
          {attachmentName ? (
            <div className="mt-2 flex flex-col gap-1">
              <div className="flex items-center justify-between h-[38px] border border-slate-200 bg-slate-50 rounded-lg px-3 dark:border-white/10 dark:bg-white/5">
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300 truncate max-w-[200px]">
                  {attachmentName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAttachmentName(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="text-rose-500 hover:text-rose-600 font-semibold"
                >
                  Sil
                </button>
              </div>
            </div>
          ) : (
            <label className="mt-2 flex items-center justify-center gap-1.5 h-[38px] border border-dashed border-slate-300 rounded-lg hover:bg-slate-100/50 dark:border-neutral-800 dark:hover:bg-slate-800/50 cursor-pointer transition">
              <FileUp className="h-4 w-4 text-slate-400" />
              <span className="text-xs text-slate-500">Yükle</span>
              <input
                ref={fileInputRef}
                name="attachment"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setAttachmentName(file.name);
                  } else {
                    setAttachmentName(null);
                  }
                }}
              />
            </label>
          )}
        </div>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}

        <div className="sm:col-span-2 flex items-center justify-end gap-2">
          <FormDraftHint warn={draft.warn} />
          <button type="button" onClick={closeForm} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100">
            Vazgeç
          </button>
          <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
            {pending ? "Kaydediliyor..." : "Sipariş Oluştur"}
          </button>
        </div>
      </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
