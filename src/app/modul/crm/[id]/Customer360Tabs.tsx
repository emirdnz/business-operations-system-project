"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Pagination } from "@/components/Pagination";
import { Badge } from "@/components/Badge";
import { fmtMoney } from "@/lib/money";

function fmtDate(d: Date | string | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(d));
}

function fmtTRY(n: number | any) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(Number(n) || 0);
}

function fmtNum(n: number | any) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(Number(n) || 0);
}

function EmptyState() {
  return (
    <div className="py-12 text-center text-slate-400 dark:text-zinc-500 text-sm">
      Henüz kayıt yok.
    </div>
  );
}

const TABS = [
  { id: "OZET", label: "Özet" },
  { id: "SIPARISLER", label: "Siparişler" },
  { id: "TEKLIFLER", label: "Teklifler" },
  { id: "FATURALAR", label: "Faturalar" },
  { id: "STOK", label: "Stok Hareketleri" },
  { id: "FINANS", label: "Finans" },
  { id: "BELGELER", label: "Belgeler" },
];

export default function Customer360Tabs({
  children,
  orders = [],
  ordersCount = 0,
  page = 1,
  limit = 10,
  quotes = [],
  invoices = [],
  stockMovements = [],
  financialMovements = [],
  documents = [],
}: any) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const initialTab = searchParams.get("tab") || "OZET";
  const [activeTab, setActiveTab] = useState(initialTab);

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tabId);
    if (tabId !== "SIPARISLER") {
      params.delete("page");
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const tableContainerCls = "overflow-x-auto erp-card rounded-2xl mt-6";
  const thCls = "border-b border-slate-200 px-5 py-3 font-medium text-left text-xs uppercase tracking-wide text-slate-400 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-100/40 bg-slate-50";
  const tdCls = "border-b border-slate-100 px-5 py-3 align-middle text-sm text-slate-700 dark:text-zinc-300 dark:border-white/[0.06]";
  
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100/50 dark:bg-white/[0.02] rounded-xl border border-slate-200/50 dark:border-white/5 w-fit mb-6">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => handleTabClick(tab.id)}
            className={`px-4 py-2 font-medium transition-all text-sm rounded-lg ${
              activeTab === tab.id
                ? "bg-white text-blue-600 shadow-sm dark:bg-zinc-800 dark:text-blue-400 ring-1 ring-slate-200/50 dark:ring-white/10"
                : "text-slate-500 hover:text-slate-800 hover:bg-white/50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-white/5"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {activeTab === "OZET" && children}

        {activeTab === "SIPARISLER" && (
          <div className={tableContainerCls}>
            {orders.length === 0 ? <EmptyState /> : (
              <>
                <table className="w-full border-separate border-spacing-0">
                  <thead>
                    <tr>
                      <th className={thCls}>Sipariş No</th>
                      <th className={thCls}>Tarih</th>
                      <th className={thCls}>Durum</th>
                      <th className={thCls}>Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o: any) => (
                      <tr key={o.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                        <td className={tdCls}>{o.orderNo}</td>
                        <td className={tdCls}>{fmtDate(o.createdAt)}</td>
                        <td className={tdCls}><Badge>{o.status}</Badge></td>
                        <td className={tdCls}>{fmtTRY(o.totalAmount)} {o.currency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="p-4 border-t border-slate-100 dark:border-white/[0.08]">
                  <Pagination page={page} limit={limit} total={ordersCount} totalPages={Math.ceil(ordersCount / limit)} />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "TEKLIFLER" && (
          <div className={tableContainerCls}>
            {quotes.length === 0 ? <EmptyState /> : (
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className={thCls}>Teklif No</th>
                    <th className={thCls}>Tarih</th>
                    <th className={thCls}>Durum</th>
                    <th className={thCls}>Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.map((q: any) => (
                    <tr key={q.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className={tdCls}>{q.quoteNo}</td>
                      <td className={tdCls}>{fmtDate(q.createdAt)}</td>
                      <td className={tdCls}><Badge>{q.status}</Badge></td>
                      <td className={tdCls}>{fmtTRY(q.totalAmount)} {q.currency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "FATURALAR" && (
          <div className={tableContainerCls}>
            {invoices.length === 0 ? <EmptyState /> : (
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className={thCls}>Fatura No</th>
                    <th className={thCls}>Tarih</th>
                    <th className={thCls}>Tip</th>
                    <th className={thCls}>Tutar</th>
                    <th className={thCls}>Ödeme Durumu</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv: any) => (
                    <tr key={inv.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className={tdCls}>{inv.invoiceNo}</td>
                      <td className={tdCls}>{fmtDate(inv.issueDate)}</td>
                      <td className={tdCls}><Badge>{inv.type}</Badge></td>
                      <td className={tdCls}>{fmtTRY(inv.totalAmount)} {inv.currency}</td>
                      <td className={tdCls}><Badge>{inv.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "STOK" && (
          <div className={tableContainerCls}>
            {stockMovements.length === 0 ? <EmptyState /> : (
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className={thCls}>Tarih</th>
                    <th className={thCls}>Malzeme</th>
                    <th className={thCls}>Tip</th>
                    <th className={thCls}>Miktar</th>
                    <th className={thCls}>Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {stockMovements.map((sm: any) => (
                    <tr key={sm.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className={tdCls}>{fmtDate(sm.date)}</td>
                      <td className={tdCls}>{sm.material?.name || "—"}</td>
                      <td className={tdCls}><Badge>{sm.type}</Badge></td>
                      <td className={tdCls}>{fmtNum(sm.quantity)} {sm.unit}</td>
                      <td className={tdCls}>{sm.unitPrice ? fmtTRY(sm.unitPrice) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "FINANS" && (
          <div className={tableContainerCls}>
            {financialMovements.length === 0 ? <EmptyState /> : (
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className={thCls}>Tarih</th>
                    <th className={thCls}>Yön</th>
                    <th className={thCls}>Açıklama</th>
                    <th className={thCls}>Tutar</th>
                    <th className={thCls}>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {financialMovements.map((fm: any) => (
                    <tr key={fm.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className={tdCls}>{fmtDate(fm.date)}</td>
                      <td className={tdCls}><Badge className={fm.direction === "GELIR" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"}>{fm.direction}</Badge></td>
                      <td className={tdCls}>{fm.description}</td>
                      <td className={tdCls}>{fmtMoney(fm.amount, fm.currency || "TRY")}</td>
                      <td className={tdCls}>{fm.settled ? <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">Ödendi</Badge> : <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">Bekliyor</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "BELGELER" && (
          <div className={tableContainerCls}>
            {documents.length === 0 ? <EmptyState /> : (
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className={thCls}>Belge Adı</th>
                    <th className={thCls}>Tarih</th>
                    <th className={thCls}>Tip</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc: any) => (
                    <tr key={doc.id} className="transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className={tdCls}>{doc.name}</td>
                      <td className={tdCls}>{fmtDate(doc.createdAt)}</td>
                      <td className={tdCls}><Badge>{doc.type}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
