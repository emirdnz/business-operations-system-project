"use client";

import { useState, useTransition, useEffect } from "react";
import { Link2, Search, Link as LinkIcon, Info, Edit, Trash2, PackageOpen, ChevronDown, ChevronRight, ChevronUp, Layers, Printer, RotateCcw } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { ERP_FIELD } from "@/lib/ui-classes";
import { linkBomToOrder, deleteBom, restoreBomAction } from "./actions";
import EditBomModal from "./EditBomModal";
import { createPortal } from "react-dom";
import { useConfirm } from "@/components/ConfirmProvider";

type BomListProps = {
  boms: any[];
  orders: any[];
  materials: any[];
  sessionRole?: string;
};

export default function BomList({ boms, orders, materials, sessionRole = "user" }: BomListProps) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [filterOrder, setFilterOrder] = useState("all");
  const [linkingBomId, setLinkingBomId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [editingBom, setEditingBom] = useState<any | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});

  const canDelete = true;

  const toggleOrder = (orderId: string) => {
    setExpandedOrders(prev => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const filteredBoms = boms.filter(b => {
    const matchesSearch = b.productName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          b.code.toLowerCase().includes(searchTerm.toLowerCase());
    if (filterOrder === "linked") return matchesSearch && b.order;
    if (filterOrder === "unlinked") return matchesSearch && !b.order;
    return matchesSearch;
  });

  const orderGroups: Record<string, { orderId: string, orderNo: string, customer?: string, boms: any[], totalMaterials: Record<string, { name: string, unit: string, quantity: number }> }> = {};
  const unlinkedBoms: any[] = [];

  filteredBoms.forEach(b => {
    if (b.order) {
      if (!orderGroups[b.order.id]) {
        orderGroups[b.order.id] = {
          orderId: b.order.id,
          orderNo: b.order.orderNo,
          customer: b.order.customer?.companyName || b.order.supplier?.companyName,
          boms: [],
          totalMaterials: {}
        };
      }
      orderGroups[b.order.id].boms.push(b);

      const orderQty = b.order?.items?.reduce((acc: number, item: any) => acc + item.quantity, 0) || 0;
      b.components.forEach((c: any) => {
        const totalRequired = orderQty > 0 ? (c.quantityPer / b.outputQty) * orderQty : c.quantityPer;
        if (!orderGroups[b.order.id].totalMaterials[c.material.id]) {
          orderGroups[b.order.id].totalMaterials[c.material.id] = { name: c.material.name, unit: c.material.unit, quantity: 0 };
        }
        orderGroups[b.order.id].totalMaterials[c.material.id].quantity += totalRequired;
      });
    } else {
      unlinkedBoms.push(b);
    }
  });

  const handleLink = (bomId: string) => {
    if (!selectedOrderId) {
      showToast("Lütfen bir sipariş seçin.", "warning");
      return;
    }
    startTransition(async () => {
      const res = await linkBomToOrder(bomId, selectedOrderId);
      if (res?.ok) {
        showToast("Siparişe bağlandı", "success");
        setLinkingBomId(null);
        setSelectedOrderId("");
      } else {
        showToast(res?.error || "Hata", "error");
      }
    });
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Reçete Silme",
      message: "Bu reçeteyi silmek istediğinize emin misiniz?",
      confirmLabel: "Sil",
      tone: "danger"
    });
    if (!ok) return;
    
    startTransition(async () => {
      const res = await deleteBom(id);
      if (res?.ok) showToast("Reçete silindi", "success");
      else showToast(res?.error || "Hata", "error");
    });
  };

  const handleRestore = async (id: string) => {
    const ok = await confirm({
      title: "Reçeteyi Geri Al",
      message: "Bu reçeteyi geri yüklemek istediğinize emin misiniz?",
      confirmLabel: "Geri Al",
    });
    if (!ok) return;
    
    startTransition(async () => {
      const res = await restoreBomAction(id);
      if (res?.ok) showToast("Reçete geri alındı", "success");
      else showToast(res?.error || "Hata", "error");
    });
  };

  const handleDeleteAll = async (ids: string[]) => {
    const ok = await confirm({
      title: "Tüm Reçeteleri Sil",
      message: `Bu siparişe ait ${ids.length} adet aktif reçeteyi silmek istediğinize emin misiniz?`,
      confirmLabel: "Tümünü Sil",
      tone: "danger"
    });
    if (!ok) return;
    
    startTransition(async () => {
      let successCount = 0;
      for (const id of ids) {
        const res = await deleteBom(id);
        if (res?.ok) successCount++;
      }
      if (successCount === ids.length) {
        showToast(`${successCount} reçete silindi`, "success");
      } else {
        showToast(`${successCount}/${ids.length} reçete silinebildi`, "error");
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Reçete adı veya kodu ile ara..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className={`${ERP_FIELD} rounded-xl py-2.5 pl-10 pr-4`}
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <select 
            value={filterOrder}
            onChange={e => setFilterOrder(e.target.value)}
            className={`${ERP_FIELD} w-full sm:w-auto rounded-xl px-4 py-2.5 font-medium`}
          >
            <option value="all">Tüm Reçeteler</option>
            <option value="linked">Siparişe Bağlı Olanlar</option>
            <option value="unlinked">Bağlantısızlar (Boşta)</option>
          </select>
        </div>
      </div>

      <div className="space-y-6">
        {Object.values(orderGroups).map(group => {
          const isExpanded = expandedOrders[group.orderId];
          const allDeleted = group.boms.length > 0 && group.boms.every(b => b.deletedAt);
          const activeIds = group.boms.filter(b => !b.deletedAt).map(b => b.id);

          return (
            <div key={group.orderId} className={`erp-card overflow-hidden rounded-2xl ${allDeleted ? 'border-rose-500/20' : 'border-emerald-500/20'}`}>
              <div 
                className={`flex cursor-pointer items-center justify-between p-5 transition ${allDeleted ? 'bg-rose-50/50 hover:bg-rose-50 dark:bg-rose-950/20 dark:hover:bg-rose-900/20' : 'bg-emerald-50/50 hover:bg-emerald-50 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/20'}`}
                onClick={() => toggleOrder(group.orderId)}
              >
                <div className="flex items-center gap-4">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full ${allDeleted ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-400' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400'}`}>
                    <PackageOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className={`font-semibold flex items-center gap-2 ${allDeleted ? 'line-through text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-zinc-100'}`}>
                      Sipariş: {group.orderNo}
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${allDeleted ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'}`}>
                        {group.boms.length} ÜRÜN REÇETESİ
                      </span>
                      {allDeleted && <span className="rounded bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 uppercase">İPTAL EDİLDİ</span>}
                    </h3>
                    {group.customer && <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">{group.customer}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {!allDeleted && canDelete && activeIds.length > 0 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteAll(activeIds); }}
                      disabled={pending}
                      className="p-2 text-rose-600 hover:text-rose-700 erp-btn-secondary rounded-md border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/30 transition disabled:opacity-50"
                      title="Tüm Aktif Reçeteleri Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <a 
                    href={`/api/mrp/order/${group.orderId}/pdf`} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="p-2 text-emerald-600 hover:text-emerald-700 erp-btn-secondary rounded-md border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition" 
                    title="Tümünü Yazdır" 
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Printer className="h-4 w-4" />
                  </a>
                  {isExpanded ? <ChevronUp className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
                </div>
              </div>
              
              {isExpanded && (
                <div className="border-t border-slate-100 p-5 dark:border-white/[0.04]">
                  <h4 className="mb-3 text-sm font-semibold text-slate-700 dark:text-zinc-200">Reçeteler ({group.boms.length})</h4>
                  <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                    {group.boms.map(b => (
                      <div key={b.id} className={`erp-card flex flex-col rounded-xl ${b.deletedAt ? 'opacity-60 grayscale' : ''}`}>
                        <div className="p-4 flex items-start justify-between gap-4">
                          <div className={`flex-1 overflow-hidden ${b.deletedAt ? 'line-through text-slate-400' : ''}`}>
                            {b.productName.includes(" — ") ? (() => {
                                const pCode = b.productName.split(" — ")[0];
                                const pName = b.productName.split(" — ").slice(1).join(" — ");
                                return (
                                  <>
                                    <h5 className="font-medium text-slate-800 dark:text-zinc-100 text-sm">{b.description || "Reçete"}</h5>
                                    <div className={`mt-1.5 mb-2 p-2 rounded-md border ${b.deletedAt ? 'bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700' : 'bg-slate-50 dark:bg-zinc-800/50 border-slate-100 dark:border-zinc-700/50'}`}>
                                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">ÜRÜN</span>
                                      <div className={`flex flex-wrap items-center gap-2 text-sm ${b.deletedAt ? 'text-slate-500 dark:text-zinc-400' : 'text-slate-700 dark:text-zinc-300'}`}>
                                        <span className={`font-mono text-xs px-1.5 py-0.5 rounded shadow-sm border ${b.deletedAt ? 'bg-slate-200 dark:bg-zinc-800 border-slate-300 dark:border-zinc-600' : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700'}`}>{pCode}</span>
                                        <span className="truncate" title={pName}>{pName}</span>
                                      </div>
                                    </div>
                                  </>
                                );
                            })() : (
                              <h5 className="font-medium text-slate-800 dark:text-zinc-100 text-sm">
                                {b.productName}
                              </h5>
                            )}
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                              {b.deletedAt && <span className="bg-rose-500/10 text-rose-500 px-1.5 py-0.5 rounded text-[10px] font-bold mr-1">SİLİNDİ</span>}
                              <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded dark:bg-zinc-800" title="Reçete Kodu">{b.code}</span>
                              <span>•</span>
                              <span>{b.outputQty} adet/reçete</span>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <a href={`/api/mrp/${b.id}/pdf`} target="_blank" rel="noopener noreferrer" className="erp-btn-ghost p-1.5 text-slate-400 hover:text-sky-600" title="Yazdır">
                              <Printer className="h-3.5 w-3.5" />
                            </a>
                            {!b.deletedAt ? (
                              <>
                                <button onClick={() => setEditingBom(b)} className="erp-btn-ghost p-1.5 text-slate-400 hover:text-sky-600">
                                  <Edit className="h-3.5 w-3.5" />
                                </button>
                                {canDelete && (
                                  <button onClick={() => handleDelete(b.id)} disabled={pending} className="erp-btn-ghost p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-50">
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            ) : (
                              canDelete && (
                                <button onClick={() => handleRestore(b.id)} disabled={pending} className="erp-btn-ghost p-1.5 text-slate-400 hover:text-emerald-600 disabled:opacity-50" title="Geri Al">
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </div>
                        <div className="erp-inset border-t p-3 text-xs">
                          <p className="text-slate-500 dark:text-zinc-400 mb-1.5 font-medium">Kullanılan Malzemeler:</p>
                          <ul className="space-y-1">
                            {b.components.map((c: any) => (
                              <li key={c.id} className="flex justify-between text-slate-600 dark:text-zinc-300">
                                <span>{c.material.name}</span>
                                <span className="font-medium">{c.material.unit.toLowerCase() === 'adet' ? Math.round(c.quantityPer) : c.quantityPer} {c.material.unit}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {unlinkedBoms.length > 0 && (filterOrder === "all" || filterOrder === "unlinked") && (
          <div className="space-y-4 pt-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 dark:text-zinc-100">
              <Info className="h-5 w-5 text-sky-500" />
              Siparişe Bağlı Olmayan Reçeteler
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
              {unlinkedBoms.map((b) => (
                <div key={b.id} className={`erp-card flex flex-col overflow-hidden rounded-2xl ${b.deletedAt ? 'opacity-60 grayscale' : ''}`}>
                  <div className="p-5 flex-1">
                    <div className="mb-3 flex items-start justify-between gap-4">
                      <div className={`flex-1 overflow-hidden ${b.deletedAt ? 'line-through text-slate-400' : ''}`}>
                        {b.productName.includes(" — ") ? (() => {
                            const pCode = b.productName.split(" — ")[0];
                            const pName = b.productName.split(" — ").slice(1).join(" — ");
                            return (
                              <>
                                <h3 className="font-semibold text-slate-800 dark:text-zinc-100">{b.description || "Reçete"}</h3>
                                <div className={`mt-1.5 mb-2 p-2 rounded-md border ${b.deletedAt ? 'bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700' : 'bg-slate-50 dark:bg-zinc-800/50 border-slate-100 dark:border-zinc-700/50'}`}>
                                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">ÜRÜN</span>
                                  <div className={`flex flex-wrap items-center gap-2 text-sm ${b.deletedAt ? 'text-slate-500 dark:text-zinc-400' : 'text-slate-700 dark:text-zinc-300'}`}>
                                    <span className={`font-mono text-xs px-1.5 py-0.5 rounded shadow-sm border ${b.deletedAt ? 'bg-slate-200 dark:bg-zinc-800 border-slate-300 dark:border-zinc-600' : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700'}`}>{pCode}</span>
                                    <span className="truncate" title={pName}>{pName}</span>
                                  </div>
                                </div>
                              </>
                            );
                        })() : (
                          <h3 className="font-semibold text-slate-800 dark:text-zinc-100">{b.productName}</h3>
                        )}
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                          {b.deletedAt && <span className="bg-rose-500/10 text-rose-500 px-1.5 py-0.5 rounded text-[10px] font-bold mr-1">SİLİNDİ</span>}
                          <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded dark:bg-zinc-800" title="Reçete Kodu">{b.code}</span>
                          <span>•</span>
                          <span>{b.outputQty} adet/reçete</span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                          <a href={`/api/mrp/${b.id}/pdf`} target="_blank" rel="noopener noreferrer" className="erp-btn-ghost p-1.5 text-slate-400 hover:text-sky-600" title="Yazdır">
                            <Printer className="h-4 w-4" />
                          </a>
                          {!b.deletedAt ? (
                            <>
                              <button onClick={() => setEditingBom(b)} className="erp-btn-ghost p-1.5 text-slate-400 hover:text-sky-600">
                                <Edit className="h-4 w-4" />
                              </button>
                              {canDelete && (
                                <button onClick={() => handleDelete(b.id)} disabled={pending} className="erp-btn-ghost p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-50">
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          ) : (
                            canDelete && (
                              <button onClick={() => handleRestore(b.id)} disabled={pending} className="erp-btn-ghost p-1.5 text-slate-400 hover:text-emerald-600 disabled:opacity-50" title="Geri Al">
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            )
                          )}
                        </div>
                    </div>
                    {b.description && <p className="mb-4 text-sm text-slate-600 dark:text-zinc-400 line-clamp-2">{b.description}</p>}
                    <div className="erp-inset rounded-lg p-3">
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">Malzemeler</p>
                      <ul className="space-y-1.5 text-sm">
                        {b.components.map((c: any) => (
                          <li key={c.id} className="flex items-center justify-between text-slate-700 dark:text-zinc-300">
                            <span className="truncate pr-2">{c.material.name}</span>
                            <span className="font-medium text-slate-700 dark:text-zinc-200 shrink-0">{c.material.unit.toLowerCase() === 'adet' ? Math.round(c.quantityPer) : c.quantityPer} {c.material.unit}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="erp-inset border-t p-4">
                    {linkingBomId === b.id ? (
                      <div className="flex flex-col gap-2">
                        <select 
                          value={selectedOrderId}
                          onChange={e => setSelectedOrderId(e.target.value)}
                          className={`${ERP_FIELD} rounded-md px-3 py-1.5`}
                        >
                          <option value="">Sipariş Seçin...</option>
                          {orders.map(o => (
                            <option key={o.id} value={o.id}>{o.orderNo}</option>
                          ))}
                        </select>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleLink(b.id)}
                            disabled={pending}
                            className="flex-1 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
                          >
                            {pending ? "Bağlanıyor..." : "Bağla"}
                          </button>
                          <button 
                            onClick={() => { setLinkingBomId(null); setSelectedOrderId(""); }}
                            className="erp-btn-ghost px-3 py-1.5 text-xs"
                          >
                            İptal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm text-sky-500/90 dark:text-sky-400/90">
                          <Info className="h-4 w-4" />
                          <span>Siparişe bağlı değil</span>
                        </div>
                        {!b.deletedAt && (
                          <button
                            onClick={() => setLinkingBomId(b.id)}
                            className="erp-btn-secondary px-3 py-1.5 text-xs"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            Siparişe Bağla
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {filteredBoms.length === 0 && (
          <div className="erp-inset col-span-full rounded-2xl border-dashed p-12 text-center text-slate-500 dark:text-zinc-400">
            Aranan kriterlere uygun reçete bulunamadı.
          </div>
        )}
      </div>

      {editingBom && mounted && createPortal(
        <EditBomModal
          bom={editingBom}
          materials={materials}
          onClose={() => setEditingBom(null)}
        />,
        document.body
      )}
    </div>
  );
}
