export function fmtDate(d: Date | null | string): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(date);
}

export function fmtDateTime(d: Date | null | string): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export function fmtTime(d: Date | null | string): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", { timeStyle: "short" }).format(date);
}

export function fmtNum(n: number, maxDecimals = 2): string {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: maxDecimals }).format(n);
}

export function fmtTRY(n: number): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

const PARA_SIMGE: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€", GBP: "£", CHF: "CHF " };
const PARA_SIRA = ["TRY", "USD", "EUR", "GBP", "CHF"];

export function fmtMultiCurrency(cur: Record<string, number>): string {
  const kodlar = Object.keys(cur).sort((a, b) => {
    const ia = PARA_SIRA.indexOf(a);
    const ib = PARA_SIRA.indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.localeCompare(b);
  });

  const parts = kodlar
    .filter((c) => Math.abs(cur[c]) >= 0.5)
    .map((c) => {
      const sym = PARA_SIMGE[c] ?? `${c} `;
      const n = cur[c];
      const govde = Math.abs(n).toLocaleString("tr-TR", { maximumFractionDigits: 0 });
      return `${n < 0 ? "−" : ""}${sym}${govde}`;
    });
  return parts.length ? parts.join(" · ") : "—";
}

export function toInputDate(d: Date | null): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}
