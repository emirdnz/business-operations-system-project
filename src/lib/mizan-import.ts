import type ExcelJS from "exceljs";

export type MizanSatiri = { kodu: string; adi: string; net: number };
export type MizanSonucu =
  | { ok: true; satirlar: MizanSatiri[]; tumHesaplar: { kodu: string; adi: string }[]; borc: number; alacak: number }
  | { ok: false; error: string };

const KOD = /^\d{3}(\.[0-9A-Za-z]+)*$/;

function hucreMetni(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && "richText" in v) return v.richText.map((r) => r.text).join("").trim();
  if (typeof v === "object" && "text" in v) return String(v.text).trim();
  if (typeof v === "object" && "result" in v) return String(v.result ?? "").trim();
  return String(v).trim();
}

export function mizanSayi(v: ExcelJS.CellValue): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (v && typeof v === "object" && "result" in v && typeof v.result === "number") return v.result;
  let t = hucreMetni(v).replace(/[₺\s]|TL|TRY/gi, "");
  if (!t) return 0;
  const eksi = /^\(.*\)$/.test(t) || t.startsWith("-");
  t = t.replace(/[()-]/g, "");
  const v1 = t.lastIndexOf(",");
  const n1 = t.lastIndexOf(".");
  if (v1 >= 0 && n1 > v1) t = t.replace(/,/g, "");
  else if (v1 >= 0) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) ? (eksi ? -n : n) : 0;
}

const sade = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/\s+/g, " ").trim();

function sutunBul(basliklar: Map<number, string>, uyar: (b: string) => boolean): number | null {
  for (const [i, b] of basliklar) if (uyar(b)) return i;
  return null;
}

const yuvarla = (n: number) => Math.round(n * 100) / 100;

export function mizanOku(sheet: ExcelJS.Worksheet): MizanSonucu {
  let baslikSatiri = 0;
  const basliklar = new Map<number, string>();
  for (let r = 1; r <= Math.min(30, sheet.rowCount); r++) {
    const row = sheet.getRow(r);
    const m = new Map<number, string>();
    row.eachCell({ includeEmpty: false }, (c, i) => m.set(i, sade(hucreMetni(c.value))));
    if ([...m.values()].some((b) => b.includes("hesap kod") || b === "kod" || b === "kodu")) {
      baslikSatiri = r;
      m.forEach((v, k) => basliklar.set(k, v));
      break;
    }
  }
  if (!baslikSatiri) return { ok: false, error: "Başlık satırı bulunamadı: dosyada \"Hesap Kodu\" sütunu olmalı." };

  const kodS = sutunBul(basliklar, (b) => b.includes("hesap kod") || b === "kod" || b === "kodu");
  const adS = sutunBul(basliklar, (b) => b.includes("hesap ad") || b === "ad" || b === "adi" || b.includes("aciklama"));
  const bakiyeBorcS = sutunBul(basliklar, (b) => b.includes("bakiye") && b.includes("borc"));
  const bakiyeAlacakS = sutunBul(basliklar, (b) => b.includes("bakiye") && b.includes("alacak"));
  const borcS = sutunBul(basliklar, (b) => !b.includes("bakiye") && b.includes("borc"));
  const alacakS = sutunBul(basliklar, (b) => !b.includes("bakiye") && b.includes("alacak"));
  if (!kodS) return { ok: false, error: "\"Hesap Kodu\" sütunu bulunamadı." };
  const bakiyeVar = bakiyeBorcS !== null && bakiyeAlacakS !== null;
  if (!bakiyeVar && (borcS === null || alacakS === null)) {
    return { ok: false, error: "Bakiye sütunları bulunamadı: \"Borç Bakiye\" ve \"Alacak Bakiye\" (ya da \"Borç\" ve \"Alacak\") olmalı." };
  }

  const hesaplar = new Map<string, { adi: string; net: number }>();
  for (let r = baslikSatiri + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const kodu = hucreMetni(row.getCell(kodS).value).replace(/\s/g, "");
    if (!KOD.test(kodu) || hesaplar.has(kodu)) continue;
    const adi = (adS ? hucreMetni(row.getCell(adS).value) : "").slice(0, 200) || kodu;
    const net = bakiyeVar
      ? mizanSayi(row.getCell(bakiyeBorcS!).value) - mizanSayi(row.getCell(bakiyeAlacakS!).value)
      : mizanSayi(row.getCell(borcS!).value) - mizanSayi(row.getCell(alacakS!).value);
    hesaplar.set(kodu, { adi, net: yuvarla(net) });
  }
  if (hesaplar.size === 0) return { ok: false, error: "Dosyada hesap satırı bulunamadı (kod biçimi 100, 100.01 …)." };

  const kodlar = [...hesaplar.keys()];
  const altHesap = (k: string) => !kodlar.some((o) => o !== k && o.startsWith(k + "."));
  const satirlar: MizanSatiri[] = kodlar
    .filter(altHesap)
    .map((kodu) => ({ kodu, adi: hesaplar.get(kodu)!.adi, net: hesaplar.get(kodu)!.net }))
    .filter((s) => Math.abs(s.net) >= 0.01)
    .sort((a, b) => a.kodu.localeCompare(b.kodu, "tr", { numeric: true }));

  const borc = yuvarla(satirlar.reduce((t, s) => t + Math.max(s.net, 0), 0));
  const alacak = yuvarla(satirlar.reduce((t, s) => t + Math.max(-s.net, 0), 0));
  const tumHesaplar = kodlar
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .map((kodu) => ({ kodu, adi: hesaplar.get(kodu)!.adi }));
  return { ok: true, satirlar, tumHesaplar, borc, alacak };
}
