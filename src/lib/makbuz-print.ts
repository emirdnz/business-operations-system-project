import { esc, fmtDate, buildPrintHtml } from "@/lib/print-kernel";

export type SirketAyari = Parameters<typeof buildPrintHtml>[0]["companySettings"];

const BIRLER = ["", "BİR", "İKİ", "ÜÇ", "DÖRT", "BEŞ", "ALTI", "YEDİ", "SEKİZ", "DOKUZ"];
const ONLAR = ["", "ON", "YİRMİ", "OTUZ", "KIRK", "ELLİ", "ALTMIŞ", "YETMİŞ", "SEKSEN", "DOKSAN"];
const BASAMAK = ["", "BİN", "MİLYON", "MİLYAR", "TRİLYON"];

function ucHane(n: number): string {
  const y = Math.floor(n / 100);
  const o = Math.floor((n % 100) / 10);
  const b = n % 10;
  let s = "";
  if (y) s += (y > 1 ? BIRLER[y] + " " : "") + "YÜZ ";
  if (o) s += ONLAR[o] + " ";
  if (b) s += BIRLER[b] + " ";
  return s;
}

export function yaziyla(tutar: number, paraBirimi = "TRY"): string {
  if (!Number.isFinite(tutar)) return "-";
  const negatif = tutar < 0;
  const mutlak = Math.abs(tutar);
  const tam = Math.floor(mutlak);
  const kurus = Math.round((mutlak - tam) * 100);

  let s = "";
  if (tam === 0) {
    s = "SIFIR ";
  } else {
    const gruplar: number[] = [];
    let kalan = tam;
    while (kalan > 0) {
      gruplar.push(kalan % 1000);
      kalan = Math.floor(kalan / 1000);
    }
    for (let i = gruplar.length - 1; i >= 0; i--) {
      const g = gruplar[i];
      if (!g) continue;
      if (i === 1 && g === 1) s += "BİN ";
      else s += ucHane(g) + BASAMAK[i] + " ";
    }
  }

  const birim = paraBirimi === "TRY" ? "TL" : esc(paraBirimi);
  let sonuc = `${s.replace(/\s+/g, " ").trim()} ${birim}`;
  if (kurus > 0) sonuc += ` ${ucHane(kurus).trim()} KR`;
  return (negatif ? "EKSİ " : "") + sonuc;
}

export function para(v: unknown, paraBirimi = "TRY"): string {
  const n = Number(v ?? 0);
  return `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${
    paraBirimi === "TRY" ? "₺" : paraBirimi
  }`;
}

export interface MakbuzSatiri {
  etiket: string;
  deger: string;
}

export interface MakbuzTablosu {
  basliklar: string[];
  satirlar: string[][];
  sagaYasli?: number[];
  toplamlar?: { etiket: string; deger: string; vurgulu?: boolean }[];
}

export interface MakbuzSecenekleri {
  belgeAdi: string;
  belgeNo: string;
  sirket: SirketAyari;
  kunye: MakbuzSatiri[];
  tutar?: { deger: number; paraBirimi?: string; etiket?: string };
  tablo?: MakbuzTablosu;
  aciklama?: string | null;
  imzalar?: string[];
  duzenleyen?: string | null;
}

const EK_CSS = `
.makbuz-tutar {
  margin: 14px 0;
  padding: 12px 16px;
  border: 2px solid #111;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
}
.makbuz-tutar .rakam { font-size: 20pt; font-weight: 700; letter-spacing: -0.5px; }
.makbuz-tutar .etiket { font-size: 9pt; text-transform: uppercase; letter-spacing: 1px; }
.makbuz-yaziyla {
  border: 1px solid #999;
  padding: 8px 12px;
  font-size: 9pt;
  margin-bottom: 14px;
}
.makbuz-yaziyla b { text-transform: uppercase; letter-spacing: 0.5px; }
.makbuz-aciklama {
  border: 1px solid #ccc;
  padding: 8px 12px;
  font-size: 9pt;
  margin-bottom: 16px;
  min-height: 40px;
}
.imza-alani {
  display: flex;
  gap: 40px;
  margin-top: 40px;
  page-break-inside: avoid;
}
.imza-kutu { flex: 1; text-align: center; }
.imza-cizgi { border-top: 1px solid #111; margin-bottom: 6px; height: 54px; }
.imza-kutu span { font-size: 9pt; text-transform: uppercase; letter-spacing: 0.5px; }
.duzenleyen { margin-top: 24px; font-size: 8pt; color: #555; }
`;

function kunyeHtml(satirlar: MakbuzSatiri[]): string {
  return satirlar
    .map(
      (s) =>
        `<div class="meta-item"><span class="meta-label">${esc(s.etiket)}</span>` +
        `<span class="meta-value">${esc(s.deger)}</span></div>`,
    )
    .join("\n");
}

function tabloHtml(t: MakbuzTablosu): string {
  const sag = new Set(t.sagaYasli ?? []);
  const bas = t.basliklar
    .map((b, i) => `<th${sag.has(i) ? ' style="text-align:right"' : ""}>${esc(b)}</th>`)
    .join("");
  const govde = t.satirlar
    .map(
      (r) =>
        "<tr>" +
        r.map((c, i) => `<td${sag.has(i) ? ' style="text-align:right"' : ""}>${esc(c)}</td>`).join("") +
        "</tr>",
    )
    .join("\n");
  const toplam = (t.toplamlar ?? [])
    .map(
      (x) =>
        `<tr class="${x.vurgulu ? "toplam-vurgu" : "toplam"}">` +
        `<td colspan="${t.basliklar.length - 1}" style="text-align:right">${esc(x.etiket)}</td>` +
        `<td style="text-align:right"><b>${esc(x.deger)}</b></td></tr>`,
    )
    .join("\n");
  return `<table><thead><tr>${bas}</tr></thead><tbody>${govde}${toplam}</tbody></table>`;
}

export function buildMakbuzHtml(o: MakbuzSecenekleri): string {
  const imzalar = o.imzalar ?? ["Teslim Eden", "Teslim Alan"];

  const parcalar: string[] = [];

  if (o.tutar) {
    parcalar.push(
      `<div class="makbuz-tutar">` +
        `<span class="etiket">${esc(o.tutar.etiket ?? "Tutar")}</span>` +
        `<span class="rakam">${esc(para(o.tutar.deger, o.tutar.paraBirimi))}</span>` +
        `</div>`,
      `<div class="makbuz-yaziyla">YALNIZ: <b>${esc(
        yaziyla(o.tutar.deger, o.tutar.paraBirimi ?? "TRY"),
      )}</b></div>`,
    );
  }

  if (o.tablo) parcalar.push(tabloHtml(o.tablo));

  if (o.aciklama) {
    parcalar.push(
      `<div class="makbuz-aciklama"><b>Açıklama:</b> ${esc(o.aciklama)}</div>`,
    );
  }

  parcalar.push(
    `<div class="imza-alani">` +
      imzalar
        .map((i) => `<div class="imza-kutu"><div class="imza-cizgi"></div><span>${esc(i)}</span></div>`)
        .join("") +
      `</div>`,
  );

  if (o.duzenleyen) {
    parcalar.push(
      `<div class="duzenleyen">Düzenleyen: ${esc(o.duzenleyen)} · ${esc(
        fmtDate(new Date()),
      )}</div>`,
    );
  }

  const html = buildPrintHtml({
    title: `${o.belgeAdi} ${o.belgeNo}`,
    docTitle: o.belgeAdi,
    docNo: o.belgeNo,
    companySettings: o.sirket,
    metaHtml: kunyeHtml(o.kunye),
    contentHtml: parcalar.join("\n"),
  });

  return html
    .replace(
      `<style id="page-orientation">@page { size: A4 landscape; }</style>`,
      `<style id="page-orientation">@page { size: A4 portrait; }</style>\n<style>${EK_CSS}</style>`,
    )
    .replace(`<body class="landscape">`, `<body>`)
    .replace(`<option value="portrait">`, `<option value="portrait" selected>`)
    .replace(`<option value="landscape" selected>`, `<option value="landscape">`);
}
