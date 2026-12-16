import { prisma } from "@/lib/prisma";

export function lineNoAt(index: number): number {
  return (index + 1) * 10;
}

export function formatLineNo(lineNo: number | null | undefined, fallbackIndex: number): string {
  const n = lineNo && lineNo > 0 ? lineNo : lineNoAt(fallbackIndex);
  return String(n).padStart(5, "0");
}

export const CUSTOMER_ROOT = "120";
export const SUPPLIER_ROOT = "320";

const TR_HARFLER = "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX";

export function accountCodeToken(companyName: string): string {
  const ad = (companyName || "").trim().toLocaleUpperCase("tr");
  const ilk = ad[0];
  if (!ilk) return "X";

  if (TR_HARFLER.includes(ilk)) return ilk;

  const sadeleşmiş = ad.replace(/[^0-9A-ZÇĞİÖŞÜ]/g, "");
  return sadeleşmiş.slice(0, 2) || "X";
}

async function kullanilanNumaralar(root: string, token: string): Promise<Set<number>> {
  const prefix = `${root}.${token}`;
  const [musteriler, tedarikciler, hesaplar] = await Promise.all([
    prisma.customer.findMany({
      where: { OR: [{ accountCode: { startsWith: prefix } }, { muhasebeKodu: { startsWith: prefix } }] },
      select: { accountCode: true, muhasebeKodu: true },
    }),
    prisma.supplier.findMany({
      where: { OR: [{ accountCode: { startsWith: prefix } }, { muhasebeKodu: { startsWith: prefix } }] },
      select: { accountCode: true, muhasebeKodu: true },
    }),
    prisma.hesapPlani.findMany({
      where: { kodu: { startsWith: prefix } },
      select: { kodu: true },
    }),
  ]);

  const kullanilan = new Set<number>();
  const oku = (kod: string | null | undefined) => {
    if (!kod) return;
    if (!kod.startsWith(`${prefix}`)) return;
    const kalan = kod.slice(prefix.length);
    if (kalan === "") {
      kullanilan.add(0);
      return;
    }
    const n = parseInt(kalan, 10);
    if (!Number.isNaN(n)) kullanilan.add(n);
  };

  for (const m of musteriler) {
    oku(m.accountCode);
    oku(m.muhasebeKodu);
  }
  for (const t of tedarikciler) {
    oku(t.accountCode);
    oku(t.muhasebeKodu);
  }
  for (const h of hesaplar) oku(h.kodu);

  return kullanilan;
}

export async function suggestCariAccountCode(
  kind: "CUSTOMER" | "SUPPLIER",
  companyName: string,
): Promise<string> {
  const root = kind === "CUSTOMER" ? CUSTOMER_ROOT : SUPPLIER_ROOT;
  const token = accountCodeToken(companyName);
  const kullanilan = await kullanilanNumaralar(root, token);

  const harfle = TR_HARFLER.includes(token);
  if (!harfle && !kullanilan.has(0)) return `${root}.${token}`;

  let n = 1;
  while (kullanilan.has(n)) n++;
  return `${root}.${token}${String(n).padStart(2, "0")}`;
}

export function isCariAccountCode(kod: string | null | undefined, root: string): boolean {
  if (!kod) return false;
  return kod.startsWith(`${root}.`) && kod.length > root.length + 1;
}
