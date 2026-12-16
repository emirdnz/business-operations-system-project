import type { PrismaClient } from "@prisma/client";

export const MATERIAL_CODE_PREFIX: string =
  (process.env.STOCK_CODE_PREFIX ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "STK";

export type MaterialCodeTag = "URN" | "HAM" | "YRM" | "SAR" | "KES";

const CATEGORY_TAG: Record<string, MaterialCodeTag> = {
  URUN: "URN",
  HAMMADDE: "HAM",
  YARI_MAMUL: "YRM",
  SARF: "SAR",
  KESICI_TAKIM: "KES",
};

export function materialCodeTag(category: string): MaterialCodeTag {
  return CATEGORY_TAG[category] ?? "HAM";
}

export function materialCodePrefix(category: string): string {
  return `${MATERIAL_CODE_PREFIX}-${materialCodeTag(category)}-`;
}

export function formatMaterialCode(category: string, seq: number): string {
  return `${materialCodePrefix(category)}${String(seq).padStart(4, "0")}`;
}

 
type MaterialCodeTx = any;

function parseSeq(code: string, prefix: string): number | null {
  if (!code.startsWith(prefix)) return null;
  const n = parseInt(code.slice(prefix.length), 10);
  return Number.isNaN(n) ? null : n;
}

export async function nextMaterialCode(
  tx: MaterialCodeTx,
  category: string,
  reservedCodes: Iterable<string> = [],
): Promise<string> {
  const prefix = materialCodePrefix(category);
  const [activeMaterials, deletedMaterials] = await Promise.all([
    tx.material.findMany({ where: { code: { startsWith: prefix } }, select: { code: true } }),
    tx.material.findMany({ where: { code: { startsWith: prefix }, deletedAt: { not: null } }, select: { code: true } }),
  ]);

  let max = 0;
  const bump = (code: string) => {
    const n = parseSeq(code, prefix);
    if (n != null) max = Math.max(max, n);
  };

  for (const m of activeMaterials) bump(m.code);
  for (const m of deletedMaterials) bump(m.code);
  for (const code of reservedCodes) bump(code);

  return formatMaterialCode(category, max + 1);
}
