import { moneyNum, type MoneyInput } from "@/lib/money";

export type CariHareket = {
  direction: string;
  method: string;
  category?: string | null;
  settled: boolean;
  amount: MoneyInput;
};

export const KARSILIKSIZ = "Karşılıksız";
export const CIRO_EDILDI = "Ciro Edildi";

export function cariEtkisi(m: CariHareket, kind: "CUSTOMER" | "SUPPLIER"): number {
  const tutar = moneyNum(m.amount);
  if (tutar < 0.01) return 0;
  const odemeYonu = kind === "CUSTOMER" ? "GELIR" : "GIDER";
  const isaret = m.direction === odemeYonu ? 1 : -1;
  if (m.method === "VADELI") return m.settled ? 0 : isaret * tutar;
  if ((m.method === "CEK" || m.method === "SENET") && m.category === KARSILIKSIZ) return 0;
  return -isaret * tutar;
}
