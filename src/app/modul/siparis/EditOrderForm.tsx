"use client";

import React, { useState, useTransition, useEffect } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import {
  ORDER_STATUS,
  ORDER_SOURCE,
  ORDER_PRIORITY,
  CURRENCIES,
} from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";
import { formatAutoStockToastMessage } from "@/lib/product-stock";
import { updateOrder } from "./actions";
import type { OrderRow } from "./OrderActions";

import SearchableCariSelect from "@/components/SearchableCariSelect";
import StockCombobox, { resolvePartyProductCode, type CustomerPartOption } from "@/components/StockCombobox";
import type { SearchableProduct } from "@/components/SearchableProductInput";
import { cariPartyKey, type CariPartyOption } from "@/lib/quote-party";
import DealContactsPicker, { type DealContactValue } from "@/components/DealContactsPicker";
import QuickProductStockButton, { type ProductStockOption } from "./QuickProductStockButton";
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

const readOnlyCls =
  "w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 outline-none dark:border-[var(--color-panel-border)] dark:bg-white/5 dark:text-zinc-300";

export default function EditOrderForm({
  order,
  parties,
  productStocks,
  customerParts = [],
  onClose,
}: {
  order: OrderRow;
  parties: CariPartyOption[];
  productStocks: ProductStockOption[];
  customerParts?: CustomerPartOption[];
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const initialPartyKey =
    order.partyType === "TEDARIKCI" && order.supplierId
      ? cariPartyKey("TEDARIKCI", order.supplierId)
      : order.customerId
        ? cariPartyKey("MUSTERI", order.customerId)
        : "";
  const [partyKey, setPartyKey] = useState(initialPartyKey);
  const [selectedParty, setSelectedParty] = useState<CariPartyOption | null>(
    () => parties.find((p) => cariPartyKey(p.partyType, p.id) === initialPartyKey) ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [noteTags, setNoteTags] = useState<string[]>(order.noteTags ?? []);
  const [pending, startTransition] = useTransition();

  const [dealContacts, setDealContacts] = useState<DealContactValue[]>(
    order.dealContacts.map((dc) => ({
      customerContactId: dc.customerContactId ?? undefined,
      freeTextName: dc.freeTextName ?? undefined,
      isPrimary: dc.isPrimary,
    })),
  );

  const [items, setItems] = useState<OrderItemInput[]>(
    order.items && order.items.length > 0
      ? order.items.map((it, idx) => ({
          id: it.id || crypto.randomUUID(),
          lineNo: (it as any).lineNo ?? (idx + 1) * 10,
          description: it.description,
          productCode: it.productCode || "",
          partyProductCode: (it as any).partyProductCode || "",
          materialType: it.materialType || "OTOMAT",
          materialId: it.materialId || "",
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          partLength: (it as any).partLength ?? undefined,
          processingTime: (it as any).processingTime ?? undefined,
          materialChart: (it as any).materialChart ?? undefined,
        }))
      : [{ id: crypto.randomUUID(), lineNo: 10, description: order.description, productCode: "", partyProductCode: "", materialType: "OTOMAT", materialId: "", quantity: order.quantity, unitPrice: order.unitPrice }]
  );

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
      const res = await updateOrder(formData);
      if (res?.ok) {
        onClose();
        showToast("Sipariş güncellendi.", "success");
        const stockMsg = formatAutoStockToastMessage(res.autoStockCards ?? []);
        if (stockMsg) showToast(stockMsg, "info");
      } else {
        setError(res?.error ?? "Bir hata oluştu.");
      }
    });
  }

  const addItem = () => {
    const lastLineNo = items.length > 0 ? (items[items.length - 1].lineNo || 0) : 0;
    const newId = crypto.randomUUID();
    setItems([...items, { id: newId, lineNo: lastLineNo + 10, description: "", productCode: "", partyProductCode: "", materialType: "OTOMAT", materialId: "", quantity: 1, unitPrice: 0, partLength: 0, processingTime: 0, materialChart: 0 }]);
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
    <div className="erp-card rounded-2xl p-5 w-[98vw] max-w-[1800px] mx-auto max-h-[90vh] overflow-y-auto">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="font-semibold text-slate-800 dark:text-[var(--color-heading)]">
          Sipariş Düzenle — {order.orderNo}
        </h3>
        <button
          onClick={onClose}
          type="button"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form action={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-left">
        <input type="hidden" name="id" value={order.id} />
        <input type="hidden" name="items" value={JSON.stringify(items)} />
        <input type="hidden" name="dealContacts" value={JSON.stringify(dealContacts)} />

        <label className="sm:col-span-2 text-xs font-medium text-slate-500">
          Cari (Müşteri / Tedarikçi) *
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              value={partyKey}
              onChange={(key, party) => {
                setPartyKey(key);
                setSelectedParty(party);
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
            <table className="w-full min-w-[1100px] table-fixed text-left text-sm whitespace-nowrap">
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
                {items.map((it) => (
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
                      <td colSpan={9} className="p-3 border-b border-slate-200 dark:border-[var(--color-panel-border)]">
                        <div className="rounded-lg border border-slate-200/60 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                          <h5 className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"></path></svg>
                            Mühendislik ve Ürün Detayları
                            <span className="font-normal normal-case text-slate-400">(tekliften otomatik gelir)</span>
                          </h5>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 whitespace-normal">
                            <label className="text-[11px] font-medium text-slate-500">
                              Parça Boyu (mm)
                              <input type="number" step="any" min="0" max={10000} value={it.partLength || ""} onChange={(e) => { clampNumberInput(e, 10000); updateItem(it.id, "partLength", Number(e.target.value)); }} className={`mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none transition focus:border-zinc-500 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-zinc-100`} placeholder="25" />
                            </label>
                            <label className="text-[11px] font-medium text-slate-500">
                              İşleme Süresi (sn)
                              <input type="number" step="any" min="0" max={10000} value={it.processingTime || ""} onChange={(e) => { clampNumberInput(e, 10000); updateItem(it.id, "processingTime", Number(e.target.value)); }} className={`mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none transition focus:border-zinc-500 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-zinc-100`} placeholder="45" />
                            </label>
                            <label className="text-[11px] font-medium text-slate-500">
                              Malzeme Cetveli (kg/m)
                              <FixedDecimalInput decimals={3} maxVal={10000} value={it.materialChart} onChange={(n) => updateItem(it.id, "materialChart", n)} className={`mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none transition focus:border-zinc-500 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-zinc-100`} />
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
          <select name="currency" defaultValue={order.currency} className={`mt-1 ${inputCls}`}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        
        <label className="text-xs font-medium text-slate-500">
          Termin Tarihi
          <input name="dueDate" type="date" defaultValue={order.dueDate} className={`mt-1 ${inputCls}`} />
        </label>

        <label className="text-xs font-medium text-slate-500">
          Durum
          <select name="status" defaultValue={order.status} className={`mt-1 ${inputCls}`}>
            {ORDER_STATUS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        
        <label className="text-xs font-medium text-slate-500">
          Kaynak
          <select name="source" defaultValue={order.source} className={`mt-1 ${inputCls}`}>
            {ORDER_SOURCE.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Öncelik
          <select name="priority" defaultValue={order.priority} className={`mt-1 ${inputCls}`}>
            {ORDER_PRIORITY.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        
        <label className="text-xs font-medium text-slate-500">
          Notlar
          <input name="notes" defaultValue={order.notes} maxLength={500} className={`mt-1 ${inputCls}`} />
        </label>

        <div className="sm:col-span-2 text-xs font-medium text-slate-500">
          Not Etiketleri
          <input type="hidden" name="noteTagsJson" value={JSON.stringify(noteTags)} />
          <div className="mt-1">
            <NoteTagsInput value={noteTags} onChange={setNoteTags} inputCls={inputCls} />
          </div>
        </div>

        {error && (
          <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}

        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:hover:bg-white/[0.04] dark:text-zinc-300">
            Vazgeç
          </button>
          <button type="submit" disabled={pending} className="erp-btn-primary disabled:opacity-60">
            {pending ? "Kaydediliyor..." : "Siparişi Güncelle"}
          </button>
        </div>
      </form>
    </div>
  );
}
