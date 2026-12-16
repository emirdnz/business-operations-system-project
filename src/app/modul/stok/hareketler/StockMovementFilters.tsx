"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { Search } from "lucide-react";
import { MOVEMENT_TYPE, MATERIAL_CATEGORY } from "@/lib/constants";
import SearchableCariSelect from "@/components/SearchableCariSelect";
import type { CariPartyOption } from "@/lib/quote-party";

type Option = { id: string; name: string };

export default function StockMovementFilters({
  materials,
  parties,
  orders,
}: {
  materials: Option[];
  parties: CariPartyOption[];
  orders: Option[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [type, setType] = useState(searchParams.get("type") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [materialId, setMaterialId] = useState(searchParams.get("materialId") || "");
  const [supplierId, setSupplierId] = useState(searchParams.get("supplierId") || "");
  const [orderId, setOrderId] = useState(searchParams.get("orderId") || "");
  const [startDate, setStartDate] = useState(searchParams.get("startDate") || "");
  const [endDate, setEndDate] = useState(searchParams.get("endDate") || "");

  const handleApply = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    
    if (type) params.set("type", type); else params.delete("type");
    if (category) params.set("category", category); else params.delete("category");
    if (materialId) params.set("materialId", materialId); else params.delete("materialId");
    if (supplierId) params.set("supplierId", supplierId); else params.delete("supplierId");
    if (orderId) params.set("orderId", orderId); else params.delete("orderId");
    if (startDate) params.set("startDate", startDate); else params.delete("startDate");
    if (endDate) params.set("endDate", endDate); else params.delete("endDate");
    
    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  }, [type, category, materialId, supplierId, orderId, startDate, endDate, pathname, router, searchParams]);

  const handleClear = () => {
    setType("");
    setCategory("");
    setMaterialId("");
    setSupplierId("");
    setOrderId("");
    setStartDate("");
    setEndDate("");
    router.push(pathname);
  };

  const inputCls = "erp-field w-full rounded-lg px-3 py-2 text-sm outline-none transition";

  return (
    <form onSubmit={handleApply} className="erp-card mb-6 rounded-2xl p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
        <label className="text-xs font-medium text-slate-500">
          Hareket Tipi
          <select value={type} onChange={e => setType(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="">Tümü</option>
            {MOVEMENT_TYPE.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Kategori
          <select value={category} onChange={e => setCategory(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="">Tümü</option>
            {MATERIAL_CATEGORY.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        
        <label className="text-xs font-medium text-slate-500">
          Malzeme
          <select value={materialId} onChange={e => setMaterialId(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="">Tümü</option>
            {materials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Tedarikçi
          <div className="mt-1">
            <SearchableCariSelect
              parties={parties}
              filterPartyTypes={["TEDARIKCI"]}
              value={supplierId}
              onChange={(id) => setSupplierId(id)}
              formBinding="none"
              allowEmpty
              emptyLabel="Tümü"
              placeholder="Tedarikçi seçin..."
              inputClassName={inputCls}
            />
          </div>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Sipariş
          <select value={orderId} onChange={e => setOrderId(e.target.value)} className={`mt-1 ${inputCls}`}>
            <option value="">Tümü</option>
            {orders.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500">
          Başlangıç
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className={`mt-1 ${inputCls}`} />
        </label>

        <label className="text-xs font-medium text-slate-500">
          Bitiş
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className={`mt-1 ${inputCls}`} />
        </label>
      </div>
      
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={handleClear} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-white/[0.06]">
          Temizle
        </button>
        <button type="submit" className="erp-btn-primary">
          <Search className="h-4 w-4" />
          Filtrele
        </button>
      </div>
    </form>
  );
}
