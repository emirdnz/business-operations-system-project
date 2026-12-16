import { matchesQuery } from "./list-search";

export const ESLESME_KISA_SAYI = 3;
export const ESLESME_ARAMA_ESIGI = 4;

export type EslesmeGorunen = {
  id: string;
  tur: "MUSTERI" | "TEDARIKCI";
  ad: string;
  kod: string;
  pasif?: boolean;
};

export function eslesmeGorunumu<T extends EslesmeGorunen>(
  satirlar: T[],
  sorgu: string,
  tumuAcik: boolean,
): { gorunen: T[]; bulunan: number; gizli: number; kutuVar: boolean; aramaVar: boolean } {
  const kutuVar = satirlar.length >= ESLESME_ARAMA_ESIGI;
  const q = kutuVar ? sorgu.trim() : "";
  const aramaVar = q !== "";
  const bulunan = aramaVar ? satirlar.filter((s) => matchesQuery(q, [s.ad, s.kod])) : satirlar;
  const gorunen = aramaVar || tumuAcik ? bulunan : bulunan.slice(0, ESLESME_KISA_SAYI);
  return { gorunen, bulunan: bulunan.length, gizli: bulunan.length - gorunen.length, kutuVar, aramaVar };
}
