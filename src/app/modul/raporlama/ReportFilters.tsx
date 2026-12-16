"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { Search } from "lucide-react";
import {
  ORDER_STATUS,
  QUOTE_STATUS,
  FIN_DIRECTION,
  WORKORDER_STATUS,
  INVOICE_STATUS,
  CUSTOMER_STATUS,
  MOVEMENT_TYPE,
  QC_RESULT,
} from "@/lib/constants";
import type { ReportId } from "@/lib/reports";
import { ERP_BTN_SECONDARY, ERP_CARD_PAD, ERP_FIELD } from "@/lib/ui-classes";

interface Props {
  activeReport: ReportId;
}

export default function ReportFilters({ activeReport }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [from, setFrom] = useState(searchParams.get("from") || "");
  const [to, setTo] = useState(searchParams.get("to") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [q, setQ] = useState(searchParams.get("q") || "");

  const getStatusOptions = () => {
    switch (activeReport) {
      case "siparis":
      case "satinalma":
        return ORDER_STATUS;
      case "teklif":
        return QUOTE_STATUS;
      case "finans":
        return FIN_DIRECTION;
      case "uretim":
        return WORKORDER_STATUS;
      case "fatura":
        return INVOICE_STATUS;
      case "cari":
        return CUSTOMER_STATUS;
      case "stok":
        return MOVEMENT_TYPE;
      case "kalite":
        return QC_RESULT;
      case "personel":
        return [
          { value: "AKTIF", label: "Aktif", badge: "" },
          { value: "PASIF", label: "Pasif", badge: "" }
        ];
      default:
        return [];
    }
  };

  const applyFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (from) params.set("from", from);
    else params.delete("from");

    if (to) params.set("to", to);
    else params.delete("to");

    if (status) params.set("status", status);
    else params.delete("status");

    if (q) params.set("q", q);
    else params.delete("q");

    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }, [from, to, status, q, pathname, router, searchParams]);

  const clearFilters = () => {
    setFrom("");
    setTo("");
    setStatus("");
    setQ("");
    router.push(pathname, { scroll: false });
  };

  return (
    <div className={`mb-6 ${ERP_CARD_PAD}`}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700 dark:text-[var(--color-text-muted)]">Başlangıç</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={ERP_FIELD}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700 dark:text-[var(--color-text-muted)]">Bitiş</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className={ERP_FIELD}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700 dark:text-[var(--color-text-muted)]">Durum</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={ERP_FIELD}
          >
            <option value="">Tümü</option>
            {getStatusOptions().map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-slate-700 dark:text-[var(--color-text-muted)]">Arama</label>
          <div className="relative">
            <input
              type="text"
              placeholder="No veya Açıklama..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className={`${ERP_FIELD} pl-9`}
            />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-[var(--color-text-muted)]" />
          </div>
        </div>

        <div className="flex items-end gap-2">
          <button
            onClick={applyFilters}
            className="erp-btn-primary flex h-[38px] flex-1"
          >
            Uygula
          </button>
          <button
            onClick={clearFilters}
            className={`${ERP_BTN_SECONDARY} flex h-[38px] flex-1 items-center justify-center px-4 text-sm`}
          >
            Temizle
          </button>
        </div>
      </div>
    </div>
  );
}
