import { CURRENCY_CODES } from "@/lib/constants";

export function paraToplami(m: Map<string, number>): string {
  const sira = (c: string) => {
    const i = (CURRENCY_CODES as readonly string[]).indexOf(c);
    return i === -1 ? 99 : i;
  };
  const parca = [...m].filter(([, n]) => Math.abs(n) >= 0.005).sort(([a], [b]) => sira(a) - sira(b));
  if (parca.length === 0) return yaz(0, "TRY");
  return parca.map(([c, n]) => yaz(n, c)).join(" · ");
}

function yaz(n: number, c: string): string {
  try {
    return new Intl.NumberFormat("tr-TR", { style: "currency", currency: c }).format(n);
  } catch {
    return `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c}`;
  }
}

export function ekle(m: Map<string, number>, para: string | null | undefined, tutar: number): void {
  const c = para || "TRY";
  m.set(c, (m.get(c) ?? 0) + tutar);
}
