"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Globe } from "lucide-react";
import { useSearchParams } from "next/navigation";
import ReportFilters from "./ReportFilters";
import type { ReportId } from "@/lib/reports";
import { ERP_CARD_PAD_LG, ERP_HEADING, ERP_MUTED } from "@/lib/ui-classes";

const REPORTS: { id: ReportId; label: string; desc: string }[] = [
  { id: "siparis", label: "Sipariş", desc: "Durum, müşteri ve tutar bazlı sipariş listesi" },
  { id: "teklif", label: "Teklif", desc: "Pipeline durumu ve kazanma oranı" },
  { id: "finans", label: "Finans", desc: "Gelir/gider hareketleri ve net nakit" },
  { id: "uretim", label: "Üretim", desc: "İş emri, fire ve makine durumu özeti" },
  { id: "fatura", label: "Fatura", desc: "Gelen ve giden faturalar" },
  { id: "cari", label: "Cari Hesap", desc: "Müşteri ve Tedarikçi listesi" },
  { id: "stok", label: "Stok", desc: "Stok giriş çıkış hareketleri" },
  { id: "satinalma", label: "Satın Alma", desc: "Tedarikçiye verilen siparişler" },
  { id: "kalite", label: "Kalite", desc: "Kalite kontrol testleri ve fire oranları" },
  { id: "personel", label: "Personel", desc: "Aktif ve pasif personel durumu" },
];

export default function ExportPanel() {
  const [activeTab, setActiveTab] = useState<ReportId>("siparis");
  const searchParams = useSearchParams();

  function exportUrl(report: string, format: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("report", report);
    params.set("format", format);
    return `/api/reports/export?${params.toString()}`;
  }

  const activeReportInfo = REPORTS.find((r) => r.id === activeTab)!;

  return (
    <div>
      <div className="scrollbar-hide mb-6 flex gap-2 overflow-x-auto border-b border-slate-200 pb-2 dark:border-[var(--color-panel-border)]">
        {REPORTS.map((r) => (
          <button
            key={r.id}
            onClick={() => setActiveTab(r.id)}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === r.id
                ? "border-b-2 border-sky-600 text-sky-600"
                : `${ERP_MUTED} hover:text-slate-800 dark:hover:text-[var(--color-heading)]`
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <ReportFilters activeReport={activeTab} />

      <div className={ERP_CARD_PAD_LG}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h3 className={`text-lg font-semibold ${ERP_HEADING}`}>{activeReportInfo.label}</h3>
            <p className={`text-sm ${ERP_MUTED}`}>{activeReportInfo.desc}</p>
          </div>
          <Download className={`h-6 w-6 shrink-0 ${ERP_MUTED}`} />
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href={exportUrl(activeTab, "xlsx")}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20"
          >
            <FileSpreadsheet className="h-5 w-5" /> Excel İndir
          </a>
          <a
            href={exportUrl(activeTab, "pdf")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
          >
            <FileText className="h-5 w-5" /> PDF İndir
          </a>
          <a
            href={exportUrl(activeTab, "html")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100 dark:bg-sky-500/10 dark:text-sky-400 dark:hover:bg-sky-500/20"
          >
            <Globe className="h-5 w-5" /> HTML Önizleme
          </a>
        </div>
      </div>
    </div>
  );
}
