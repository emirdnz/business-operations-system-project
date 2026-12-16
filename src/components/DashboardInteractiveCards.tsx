"use client";

import { useState, useTransition } from "react";
import { 
  ShoppingCart, FileText, AlertCircle, Receipt, Users, 
  ClipboardList, Truck, Cog, Loader2 
} from "lucide-react";
import { motion } from "framer-motion";
import Modal from "@/components/Modal";
import { getDashboardCardDetails } from "@/app/actions/dashboard";
import { Badge } from "@/components/Badge";

const CARD_ICONS = [ShoppingCart, FileText, AlertCircle, Receipt, Users, ClipboardList, Truck, Cog];
const CARD_COLORS = [
  "from-sky-500 to-blue-600",
  "from-emerald-500 to-green-600",
  "from-rose-500 to-red-600",
  "from-amber-500 to-orange-600",
  "from-violet-500 to-purple-600",
  "from-cyan-500 to-sky-600",
  "from-indigo-500 to-violet-600",
  "from-slate-500 to-slate-700",
];

interface CardInfo {
  id: string;
  label: string;
  value: string;
  sub: string;
}

export default function DashboardInteractiveCards({ cards }: { cards: CardInfo[] }) {
  const [selectedCard, setSelectedCard] = useState<CardInfo | null>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [isPending, startTransition] = useTransition();

  const handleCardClick = (card: CardInfo) => {
    setSelectedCard(card);
    setDetailData(null);
    startTransition(async () => {
      const result = await getDashboardCardDetails(card.id);
      setDetailData(result);
    });
  };

  const renderDrawerContent = () => {
    if (isPending || !detailData) {
      return (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
        </div>
      );
    }

    if (detailData.error) {
      return <p className="text-red-400">{detailData.error}</p>;
    }

    const d = detailData.data;

    if (!d || d.length === 0) {
      return <p className="text-sm text-zinc-500">Bu kategori için veri bulunamadı.</p>;
    }

    if (detailData.type === "invoices" || detailData.type === "balances") {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {d.map((inv: any) => (
            <div key={inv.id} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#111111] flex flex-col justify-between hover:border-zinc-300 dark:hover:border-white/20 transition-colors">
              <div>
                <p className="font-semibold text-lg text-zinc-800 dark:text-zinc-100 mb-1">{inv.customer?.companyName || "Bilinmiyor"}</p>
                <div className="flex items-center gap-2 mb-4">
                  <Badge className="bg-slate-100 text-slate-600">{inv.invoiceNo}</Badge>
                  {inv.dueDate && (
                    <span className="text-[11px] text-zinc-500">
                      Vade: {new Date(inv.dueDate).toLocaleDateString('tr-TR')}
                    </span>
                  )}
                </div>
              </div>
              <div className="pt-4 border-t border-zinc-100 dark:border-white/5 flex items-end justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  {detailData.type === "balances" ? "Kalan Bakiye" : "Toplam"}
                </span>
                <p className="font-bold text-xl text-zinc-900 dark:text-zinc-50">
                  {detailData.type === "balances" ? inv.balance.toLocaleString('tr-TR') : inv.totalAmount.toLocaleString('tr-TR')} {inv.currency}
                </p>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (detailData.type === "taxes") {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {d.map((tax: any) => (
            <div key={tax.id} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#111111] flex flex-col justify-between hover:border-zinc-300 dark:hover:border-white/20 transition-colors">
              <div>
                <p className="font-semibold text-lg text-zinc-800 dark:text-zinc-100 mb-2">{tax.description || "Vergi Ödemesi"}</p>
                <p className="text-xs text-zinc-500 mb-4 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  {new Date(tax.date).toLocaleDateString('tr-TR')}
                </p>
              </div>
              <div className="pt-4 border-t border-zinc-100 dark:border-white/5 flex items-end justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Tutar</span>
                <p className="font-bold text-xl text-zinc-900 dark:text-zinc-50">
                  {tax.amount.toLocaleString('tr-TR')} {tax.currency}
                </p>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (detailData.type === "customers") {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {d.map((c: any) => (
            <div key={c.id} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#111111] flex flex-col hover:border-zinc-300 dark:hover:border-white/20 transition-colors">
              <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold mb-4">
                {c.companyName.charAt(0)}
              </div>
              <p className="font-semibold text-zinc-800 dark:text-zinc-100 mb-4 flex-1 line-clamp-2">{c.companyName}</p>
              <div className="pt-3 border-t border-zinc-100 dark:border-white/5 flex flex-col gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center gap-2">
                  <span className="w-4">📞</span> <span className="truncate">{c.phone || "Belirtilmemiş"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-4">✉️</span> <span className="truncate">{c.email || "Belirtilmemiş"}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (detailData.type === "orders") {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {d.map((o: any) => (
            <div key={o.id} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#111111] flex flex-col justify-between hover:border-zinc-300 dark:hover:border-white/20 transition-colors">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Badge className={o.status === 'TESLIM' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}>{o.status}</Badge>
                  <span className="text-[11px] font-mono text-zinc-400">{o.orderNo}</span>
                </div>
                <p className="font-semibold text-zinc-800 dark:text-zinc-100 mb-4 line-clamp-2">{o.customer?.companyName || "Bilinmiyor"}</p>
              </div>
              <div className="pt-4 border-t border-zinc-100 dark:border-white/5 flex items-end justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Sipariş Tutarı</span>
                <span className="font-bold text-xl text-zinc-900 dark:text-zinc-50">
                  {o.totalAmount?.toLocaleString('tr-TR')} {o.currency}
                </span>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (detailData.type === "machines") {
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {d.map((m: any) => (
            <div key={m.id} className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#111111] hover:border-zinc-300 dark:hover:border-white/20 transition-colors">
              <div className={`h-4 w-4 rounded-full mb-3 shadow-sm ${m.status === 'AKTIF' ? 'bg-emerald-500 shadow-emerald-500/50' : m.status === 'BEKLEMEDE' ? 'bg-amber-500 shadow-amber-500/50' : 'bg-rose-500 shadow-rose-500/50'}`} />
              <p className="font-semibold text-sm text-zinc-800 dark:text-zinc-100 text-center mb-1">{m.name}</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{m.brand}</p>
              <Badge className="bg-slate-100 text-slate-600 mt-3 text-[10px]">{m.status}</Badge>
            </div>
          ))}
        </div>
      );
    }

    return null;
  };

  return (
    <>
      <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => {
          const Icon = CARD_ICONS[i] ?? ShoppingCart;
          return (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.4, ease: "easeOut" }}
              key={c.id}
              onClick={() => handleCardClick(c)}
              className="group cursor-pointer rounded-2xl erp-glass p-5 transition-all hover:scale-[1.02]"
            >
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${CARD_COLORS[i]} text-white opacity-90 transition-transform group-hover:scale-110`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-xl font-bold text-zinc-900 dark:text-zinc-100 md:text-2xl">
                {c.value}
              </p>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">{c.label}</p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">{c.sub}</p>
            </motion.div>
          );
        })}
      </section>

      <Modal
        isOpen={selectedCard !== null}
        onClose={() => setSelectedCard(null)}
        title={selectedCard?.label || "Detaylar"}
        maxWidth="max-w-7xl"
      >
        <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">{selectedCard?.value}</p>
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-1">{selectedCard?.sub}</p>
          </div>
        </div>
        
        {renderDrawerContent()}
      </Modal>
    </>
  );
}
