import type { ReportSummary } from "./types";

export function fmtTRY(n: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(n);
}

export function fmtPercent(n: number): string {
  return `%${(Math.round(n * 10) / 10).toFixed(1)}`;
}

export function makeSummaryRow(label: string, value: string): ReportSummary {
  return { label, value };
}
