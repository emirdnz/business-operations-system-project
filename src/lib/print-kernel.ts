import { formatPhone } from "@/lib/phone";
import { normalizeLogoScale } from "@/lib/logo-fit";
import { companyInitials, companyNameOf } from "@/lib/company-brand";

export function esc(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function contactBlock(name: string | null, phone: string, email: string): string {
  const line = (k: string, v: string) =>
    v ? `<span class="contact-line"><span class="k">${k}</span>${esc(v)}</span>` : "";
  return `${esc(name || "—")}${line("Tel", formatPhone(phone))}${line("E-posta", email)}`;
}

export function noteTagsHtml(tags: string[] | null | undefined): string {
  if (!tags || tags.length === 0) return "";
  return `<div class="tags">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>`;
}

export function fmtDate(d: Date | null): string {
  return d ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" }).format(d) : "—";
}

export const printCss = `
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", system-ui, sans-serif; color: #111; margin: 0; padding: 28px 32px; font-size: 11px; }
  .toolbar { display: flex; gap: 8px; align-items: center; justify-content: flex-end; margin-bottom: 16px; }
  .toolbar select { cursor: pointer; border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 10px; font-size: 13px; font-weight: 600; color: #334155; background: #fff; }
  .toolbar button { cursor: pointer; border: none; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; }
  .btn-print { background: #0284c7; color: #fff; }
  .btn-close { background: #e2e8f0; color: #334155; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; }
  .company-box { display: flex; align-items: stretch; border: 1px solid #94a3b8; border-radius: 8px; overflow: hidden; }
  .company-box .logo-cell { display: flex; align-items: center; justify-content: center; padding: 10px 16px; border-right: 1px solid #94a3b8; background: #f8fafc; }
  /* Logo kutusu geniş logoya göre (30 Kas: 96px genişlikte 2,65 oranlı logo 96×36'ya sıkışıyordu).
     --logo-scale = Ayarlar → Çıktılarda logo boyutu; kutu hiç aşılmaz. */
  .company-box .logo-cell img { max-height: calc(64px * var(--logo-scale, 1)); max-width: calc(150px * var(--logo-scale, 1)); object-fit: contain; }
  .company-box .logo-placeholder { width: 64px; height: 64px; border-radius: 6px; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 16px; }
  .company-box .info-cell { padding: 10px 16px; }
  .company-box .brand { border-bottom: 1px solid #94a3b8; padding-bottom: 4px; margin-bottom: 4px; }
  .company-box .addr-line { border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 4px; }
  .company-box .contact-cols { display: flex; }
  .company-box .contact-cols .col { flex: 0 0 auto; }
  .company-box .contact-cols .col + .col { border-left: 1px solid #cbd5e1; padding-left: 10px; margin-left: 10px; }
  .brand { font-size: 15px; font-weight: 800; letter-spacing: -0.3px; }
  .brand small { display: block; font-size: 9px; font-weight: 500; color: #64748b; letter-spacing: 1px; text-transform: uppercase; }
  .doc-title { text-align: right; }
  .doc-title h1 { margin: 0; font-size: 18px; letter-spacing: 2px; }
  .doc-title .no { font-family: monospace; font-size: 13px; color: #0284c7; font-weight: 700; }
  .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 24px; margin: 12px 0 14px; }
  .meta div { padding: 4px 0; border-bottom: 1px dashed #cbd5e1; }
  .meta .label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; }
  .meta .value { font-size: 12px; font-weight: 600; margin-top: 2px; }
  .meta .contact-line { display: block; margin-top: 2px; font-size: 11px; font-weight: 500; color: #334155; }
  .meta .contact-line .k { display: inline-block; min-width: 46px; margin-right: 6px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #475569; margin: 14px 0 6px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; color: #475569; }
  td.num, th.num { text-align: right; width: 90px; }
  td.num:first-child, th.num:first-child { text-align: center; width: 48px; }
  .totals-table { width: 260px; margin-left: auto; margin-top: 12px; border: none; }
  .totals-table td { border: none; padding: 4px 8px; text-align: right; white-space: nowrap; } /* "ÖNGÖRÜLEN TOPLAM 18.750,00 TL" iki satıra kırılmasın (30 Kas) */
  .totals-table td:first-child { color: #64748b; font-size: 10px; text-transform: uppercase; font-weight: 600; }
  .totals-table .grand-total td { border-top: 2px solid #0f172a; font-size: 14px; font-weight: 800; color: #0f172a; }
  .notes { margin-top: 10px; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; min-height: 40px; }
  .notes .tags { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
  .notes .tag { display: inline-block; padding: 2px 9px; border: 1px solid #94a3b8; border-radius: 999px; background: #f1f5f9; font-size: 10px; font-weight: 600; color: #334155; }
  .footer { margin-top: 22px; display: flex; justify-content: space-between; gap: 40px; }
  .footer .sigbox { flex: 1; border-top: 1px solid #475569; padding-top: 5px; font-size: 10px; color: #64748b; text-align: center; }
  .printed { margin-top: 10px; font-size: 9px; color: #94a3b8; text-align: right; }
  .company-info { margin-top: 3px; font-size: 10px; font-weight: normal; color: #475569; }
  body.landscape { font-size: 9px; }
  body.landscape .brand { font-size: 13px; }
  body.landscape .doc-title h1 { font-size: 24px; }
  body.landscape .doc-title .no { font-size: 16px; }
  body.landscape header { padding-bottom: 7px; }
  body.landscape .company-box .logo-cell img { max-height: calc(52px * var(--logo-scale, 1)); max-width: calc(130px * var(--logo-scale, 1)); }
  body.landscape .company-box .logo-placeholder { width: 52px; height: 52px; font-size: 13px; }
  body.landscape .company-box .logo-cell { padding: 8px 14px; }
  body.landscape .company-box .info-cell { padding: 8px 14px; }
  body.landscape .company-box .brand { font-size: 14px; }
  body.landscape .company-box .company-info { font-size: 9.5px; }
  body.landscape .meta { margin: 8px 0 10px; gap: 3px 24px; }
  body.landscape .meta div { padding: 3px 0; }
  body.landscape .meta .value { font-size: 10px; }
  body.landscape .meta .contact-line { font-size: 9.5px; }
  body.landscape h2 { margin: 10px 0 4px; }
  body.landscape th, body.landscape td { padding: 4px 6px; }
  body.landscape .notes { margin-top: 8px; padding: 6px 8px; min-height: 30px; }
  body.landscape .footer { margin-top: 14px; }
  .fit-sheet, .wo-page, .bom-page { display: flow-root; }
  @page { size: A4; margin: 0; }
  @media print {
    .toolbar { display: none; }
    body { padding: 8mm; }
  }
`;

const FIT_MIN_ZOOM = 0.7;
const fitScript = `<script>
(function () {
  var MIN = ${FIT_MIN_ZOOM}, SAFE = 0.97, PX = 96 / 25.4;
  function mm(v) {
    v = String(v || "").trim();
    var n = parseFloat(v);
    if (!v || isNaN(n)) return null;
    if (/mm$/.test(v)) return n;
    if (/cm$/.test(v)) return n * 10;
    if (/in$/.test(v)) return n * 25.4;
    if (/pt$/.test(v)) return n * 25.4 / 72;
    if (/px$/.test(v)) return n / PX;
    return n === 0 ? 0 : null;
  }
  function sides(style, prop, into) {
    ["Top", "Right", "Bottom", "Left"].forEach(function (s) {
      var v = mm(style[prop + s]);
      if (v !== null) into[s] = v;
    });
  }
  function walk(rules, inPrint, out) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.type === 4) {
        var t = r.media.mediaText;
        if (/\\bprint\\b/.test(t) && !/\\bnot\\s+print\\b/.test(t)) walk(r.cssRules, true, out);
      }
      else if (r.type === 6) sides(r.style, "margin", out.page);
      else if (r.type === 1 && inPrint && r.selectorText === "body") sides(r.style, "padding", out.body);
      else if (r.cssRules) walk(r.cssRules, inPrint, out);
    }
  }
  function area() {
    var out = { page: { Top: 0, Right: 0, Bottom: 0, Left: 0 }, body: { Top: 0, Right: 0, Bottom: 0, Left: 0 } };
    for (var i = 0; i < document.styleSheets.length; i++) {
      try { walk(document.styleSheets[i].cssRules, false, out); } catch (e) {}
    }
    var o = document.getElementById("page-orientation");
    var land = o ? /landscape/.test(o.textContent) : document.body.classList.contains("landscape");
    var pw = land ? 297 : 210, ph = land ? 210 : 297;
    return {
      w: (pw - out.page.Left - out.page.Right - out.body.Left - out.body.Right) * PX,
      h: (ph - out.page.Top - out.page.Bottom) * PX,
      padTop: out.body.Top * PX,
      padBottom: out.body.Bottom * PX
    };
  }
  function units() {
    var sheet = document.querySelector(".fit-sheet");
    if (!sheet) return [];
    var list = sheet.querySelectorAll(".wo-page, .bom-page");
    return list.length ? Array.prototype.slice.call(list) : [sheet];
  }
  function reset() {
    units().forEach(function (el) { el.style.zoom = ""; el.style.width = ""; });
  }
  function fit() {
    try {
      reset();
      // zoom'u tanımayan tarayıcıda genişletilmiş kutu kâğıttan taşar; dokunma.
      if (!(window.CSS && CSS.supports && CSS.supports("zoom", "1"))) return;
      var a = area(), W = a.w * 0.995, list = units();
      if (!(W > 0)) return;
      list.forEach(function (el, idx) {
        // body dolgusu yalnız ilk sayfanın üstünde, son sayfanın altında basılır.
        var H = (a.h - (idx === 0 ? a.padTop : 0) - (idx === list.length - 1 ? a.padBottom : 0)) * SAFE;
        if (!(H > 0)) return;
        var z = 1, h;
        for (var i = 0; i < 6; i++) {
          el.style.width = W / z + "px";
          h = el.getBoundingClientRect().height;
          var nz = Math.min(1, H / h);
          if (Math.abs(nz - z) < 0.003) break;
          z = nz;
        }
        el.style.width = W / z + "px";
        h = el.getBoundingClientRect().height;
        // Yana taşan içerik (nowrap sütun, geniş tablo) da hesaba girer.
        var sw = el.scrollWidth;
        var zf = Math.min(z, H / h, W / Math.max(sw, 1));
        if (zf < MIN) { el.style.width = ""; return; }
        if (sw > W / z + 1) el.style.width = sw + "px"; // başlık da tablo kadar uzasın

        el.style.zoom = String(zf);
      });
    } catch (e) { reset(); }
  }
  window.addEventListener("beforeprint", fit);
  window.addEventListener("afterprint", reset);
})();
</script>`;

export interface PrintKernelOptions {
  title: string;
  docTitle: string;
  docNo: string;
  companySettings: { companyName: string; address?: string | null; phone?: string | null; taxOffice?: string | null; taxNumber?: string | null; logo?: string | null; logoScale?: number | null; } | null;
  metaHtml: string;
  contentHtml: string;
  footerHtml?: string;
}

export function buildPrintHtml(opts: PrintKernelOptions): string {
  const company = opts.companySettings;

  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(opts.title)}</title>
<style>
${printCss}
</style>
<style id="page-orientation">@page { size: A4 landscape; }</style>
</head>
<body class="landscape">
  <div class="toolbar">
    <select onchange="document.getElementById('page-orientation').textContent = '@page { size: A4 ' + this.value + '; }'; document.body.classList.toggle('landscape', this.value === 'landscape');">
      <option value="portrait">Dikey (Portre)</option>
      <option value="landscape" selected>Yatay (Manzara)</option>
    </select>
    <button class="btn-print" onclick="window.print()">Yazdır</button>
    <button class="btn-close" onclick="window.close()">Kapat</button>
  </div>
  <div class="fit-sheet">

  <header>
    <div class="company-box">
      <div class="logo-cell" style="--logo-scale:${normalizeLogoScale(company?.logoScale) / 100}">
        ${company?.logo
          ? `<img src="${esc(company.logo)}" alt="Logo"/>`
          : `<div class="logo-placeholder">${esc(companyInitials(companyNameOf(company)))}</div>`}
      </div>
      <div class="info-cell">
        <div class="brand">${esc(companyNameOf(company))}</div>
        <div class="company-info addr-line">${esc(company?.address || "-")}</div>
        <div class="contact-cols">
          <div class="col company-info">Tel: ${esc(company?.phone || "-")}</div>
          <div class="col company-info">V.D.: ${esc(company?.taxOffice || "-")} &nbsp;|&nbsp; Vergi No: ${esc(company?.taxNumber || "-")}</div>
        </div>
      </div>
    </div>
    <div class="doc-title">
      <h1>${esc(opts.docTitle)}</h1>
      <span class="no">${esc(opts.docNo)}</span>
    </div>
  </header>

  <div class="meta">
    ${opts.metaHtml}
  </div>

  ${opts.contentHtml}

  ${opts.footerHtml || ""}
  </div>
${fitScript}
</body>
</html>`;
}

export function wrapPrintDocument(title: string, bodyPagesHtml: string, extraCss: string = ""): string {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
${printCss}
${extraCss}
</style>
<style id="page-orientation">@page { size: A4 landscape; }</style>
</head>
<body class="landscape">
  <div class="toolbar">
    <select onchange="document.getElementById('page-orientation').textContent = '@page { size: A4 ' + this.value + '; }'; document.body.classList.toggle('landscape', this.value === 'landscape');">
      <option value="portrait">Dikey (Portre)</option>
      <option value="landscape" selected>Yatay (Manzara)</option>
    </select>
    <button class="btn-print" onclick="window.print()">Yazdır</button>
    <button class="btn-close" onclick="window.close()">Kapat</button>
  </div>
  <div class="fit-sheet">
  ${bodyPagesHtml}
  </div>
${fitScript}
</body>
</html>`;
}
