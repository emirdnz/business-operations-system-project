"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/components/I18nProvider";
import { englishTexts } from "@/lib/i18n/dictionary";
import { originalText, translationState } from "@/lib/i18n/dom-original";

type ScreenDict = { exact: Record<string, string>; patterns: Record<string, string> };
type Pattern = { re: RegExp; en: string; order: number[]; anchor: string; free: boolean[] };

const ATTRS = ["placeholder", "title", "aria-label", "alt"] as const;
const ATTR_SELECTOR = ATTRS.map((a) => `[${a}]`).join(",");
const SKIP_TEXT_SELECTOR =
  "script,style,noscript,textarea,code,pre,[data-no-translate],[contenteditable=''],[contenteditable='true']";
const SKIP_ATTR_SELECTOR = "[data-no-translate]";
export const I18N_PENDING_ATTR = "data-i18n-pending";
const MAX_HIDE_MS = 1500;
const RETRY_MS = 100;
const FAST_TRIES = 50;
const SLOW_RETRY_MS = 1000;
const MAX_TRIES = 170;
const CACHE_MAX = 20000;

function hasReactFiber(node: Node | null): boolean {
  return !!node && Object.keys(node).some((k) => k.startsWith("__reactFiber$"));
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const squash = (s: string) => s.trim().replace(/\s+/g, " ");

function compilePattern(tr: string, en: string): Pattern {
  const parts = tr.split(/\{(\d+)\}/);
  let src = "^";
  const order: number[] = [];
  const free: boolean[] = [];
  const literals = parts.filter((_, i) => i % 2 === 0);
  const longText = literals.join(" ").split(/\s+/).filter((w) => /\p{L}/u.test(w)).length >= 3;
  parts.forEach((part, i) => {
    if (i % 2 === 0) src += escapeRe(part);
    else {
      src += "(.+?)";
      order.push(Number(part));
      free.push(longText || /[:·•]\s*$|["“(]$|^(?:Günaydın|İyi günler|İyi akşamlar), $/.test(parts[i - 1]));
    }
  });
  const anchor = literals.reduce((a, b) => (b.length > a.length ? b : a), "");
  return { re: new RegExp(`${src}$`, "s"), en, order, anchor, free };
}

const MONTHS: Record<string, string> = {
  Ocak: "January", Şubat: "February", Mart: "March", Nisan: "April", Mayıs: "May", Haziran: "June",
  Temmuz: "July", Ağustos: "August", Eylül: "September", Ekim: "October", Kasım: "November", Aralık: "December",
  Oca: "Jan", Şub: "Feb", Mar: "Mar", Nis: "Apr", Haz: "Jun", Tem: "Jul", Ağu: "Aug", Eyl: "Sep", Eki: "Oct",
  Kas: "Nov", Ara: "Dec",
};
const DAYS: Record<string, string> = {
  Pazartesi: "Monday", Salı: "Tuesday", Çarşamba: "Wednesday", Perşembe: "Thursday",
  Cumartesi: "Saturday", Cuma: "Friday", Pazar: "Sunday",
};
const MONTH_ALT = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DAY_ALT = Object.keys(DAYS).sort((a, b) => b.length - a.length).join("|");
const ONE_DATE =
  `(?:(?:${DAY_ALT}),? )?\\d{1,2} (?:${MONTH_ALT})(?: \\d{4})?(?:,? (?:${DAY_ALT}))?` +
  `(?:,? \\d{1,2}:\\d{2}(?::\\d{2})?)?`;
const DATE_WHOLE_RE = new RegExp(`^${ONE_DATE}(?: [–-] ${ONE_DATE})?$`, "u");
const DATE_RE = new RegExp(`(\\d{1,2}) (${MONTH_ALT})(?!\\p{L})`, "gu");
const DAY_RE = new RegExp(`(?<!\\p{L})(${DAY_ALT})(?!\\p{L})`, "gu");
const NUMERIC_RE = /^[\d\s.,:%+\-–/()×x₺$€]*\d[\d\s.,:%+\-–/()×x₺$€]*$/u;
const CODE_RE = /^[\p{Lu}\d][\p{Lu}\d\-_/.]*\d[\p{Lu}\d\-_/.]*$/u;

const STATUS_CODES = new Map<string, string>(Object.entries({
  ALINDI: "RECEIVED", URETIMDE: "IN PRODUCTION", KALITE: "QUALITY", FATURA_BEKLIYOR: "WAITING FOR INVOICE",
  SEVK_BEKLIYOR: "WAITING FOR SHIPMENT", KISMI_TESLIM: "PARTIAL DELIVERY", TAMAMLANDI: "COMPLETED",
  TESLIM: "DELIVERED", IPTAL: "CANCELLED", TASLAK: "DRAFT", GONDERILDI: "SENT", REVIZE: "REVISED",
  KABUL: "ACCEPTED", RED: "REJECTED", BEKLIYOR: "WAITING", DEVAM: "IN PROGRESS", ONAYLANDI: "APPROVED",
  ONAY_BEKLIYOR: "WAITING FOR APPROVAL", KISMI_GELDI: "PARTLY RECEIVED", KAPLAMA: "PLATING",
  ISIL_ISLEM: "HEAT TREATMENT", TASLAMA: "GRINDING", POLISAJ: "POLISHING",
  FASON_FREZE: "SUBCONTRACT MILLING", LAZER_KESIM: "LASER CUTTING", DIGER: "OTHER",
}));

function translateDate(text: string): string | null {
  if (!DATE_WHOLE_RE.test(text)) return null;
  return text
    .replace(DATE_RE, (_, day: string, month: string) => `${day} ${MONTHS[month]}`)
    .replace(DAY_RE, (day: string) => DAYS[day]);
}

export function createTranslator(dict: ScreenDict) {
  const exact = new Map(Object.entries(dict.exact));
  const patterns = Object.entries(dict.patterns)
    .map(([tr, en]) => compilePattern(tr, en))
    .sort((a, b) => b.anchor.length - a.anchor.length);

  const known = (v: string) => {
    const en = exact.get(v);
    return en !== undefined && en !== v;
  };
  const safeValue = (v: string) =>
    NUMERIC_RE.test(v) || CODE_RE.test(v) || known(v) || STATUS_CODES.has(v) || DATE_WHOLE_RE.test(v);

  function byPattern(core: string): string | undefined {
    for (const p of patterns) {
      if (p.anchor && !core.includes(p.anchor)) continue;
      const hit = p.re.exec(core);
      if (!hit) continue;
      const values = p.order.map((_, i) => hit[i + 1] ?? "");
      if (!values.every((v, i) => p.free[i] || safeValue(v.trim()))) continue;
      return p.en.replace(/\{(\d+)\}/g, (_, n: string) => {
        const i = p.order.indexOf(Number(n));
        const value = i >= 0 ? values[i] : "";
        const v = value.trim();
        const done = v ? translateCore(v, false) : undefined;
        return done === undefined ? value : value.replace(v, done);
      });
    }
    return undefined;
  }

  function translateCore(core: string, splitParts = true): string | undefined {
    const direct = exact.get(core) ?? STATUS_CODES.get(core) ?? byPattern(core);
    if (direct !== undefined) return direct;
    if (splitParts) {
      for (const sep of [" · ", ": "]) {
        if (!core.includes(sep)) continue;
        const parts = core.split(sep);
        const done = parts.map((part) => translateCore(part.trim(), false) ?? part);
        if (done.some((d, i) => d !== parts[i])) return done.join(sep);
      }
    }
    const date = translateDate(core);
    if (date !== null) return date;
    if (splitParts && core.includes(", ")) {
      const parts = core.split(", ").map((part) => translateCore(part, false));
      if (parts.every((part) => part !== undefined)) return parts.join(", ");
    }
    return undefined;
  }

  const cache = new Map<string, string | null>();
  return (raw: string): string | null => {
    const cached = cache.get(raw);
    if (cached !== undefined) return cached;
    let result: string | null = null;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    if (m) {
      const core = m[2].replace(/\s+/g, " ");
      if (core.length >= 2 && /\p{L}/u.test(core)) {
        const en = translateCore(core);
        if (en !== undefined && en !== core) result = m[1] + en + m[3];
      }
    }
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(raw, result);
    return result;
  };
}

export default function DomTranslator() {
  const { locale } = useI18n();
  const pathname = usePathname();
  const isPrintPage = pathname?.endsWith("/yazdir") ?? false;

  useEffect(() => {
    const root = document.documentElement;
    const reveal = () => root.removeAttribute(I18N_PENDING_ATTR);
    if (locale !== "en") {
      reveal();
      return;
    }
    if (isPrintPage) {
      reveal();
      root.setAttribute("lang", "tr");
      return () => root.setAttribute("lang", "en");
    }

    translationState.active = true;
    let cancelled = false;
    let printing = false;
    let observer: MutationObserver | null = null;
    let retryTimer: number | undefined;
    let retryDelay = 0;
    let onBeforePrint: (() => void) | undefined;
    let onAfterPrint: (() => void) | undefined;
    const hideTimer = window.setTimeout(reveal, MAX_HIDE_MS);

    import("@/lib/i18n/en-screen.json")
      .then((mod) => {
        if (cancelled) return;
        const dict = mod.default as ScreenDict;
        const translate = createTranslator(dict);
        const knownEnglish = new Set([
          ...englishTexts(),
          ...Object.entries(dict.exact).filter(([tr, en]) => tr !== en).map(([, en]) => en),
        ]);
        const writtenText = new WeakMap<Node, string>();
        const writtenAttr = new WeakMap<Element, Record<string, string>>();
        const markedTr = new WeakSet<Element>();
        const pending = new Set<Node>();
        const tries = new WeakMap<Node, number>();

        const schedule = (fast: boolean) => {
          if (cancelled) return;
          const delay = fast ? RETRY_MS : SLOW_RETRY_MS;
          if (retryTimer !== undefined) {
            if (delay >= retryDelay) return;
            window.clearTimeout(retryTimer);
          }
          retryDelay = delay;
          retryTimer = window.setTimeout(retry, delay);
        };

        const waitForReact = (node: Node) => {
          const n = tries.get(node) ?? 0;
          if (n >= MAX_TRIES) return;
          pending.add(node);
          schedule(n < FAST_TRIES);
        };

        const isTurkishData = (parent: Element, value: string) => {
          const core = squash(value);
          if (!/\p{Ll}/u.test(core) || knownEnglish.has(core)) return false;
          if (squash(parent.textContent ?? "") !== core) return false;
          return !!parent.closest(".uppercase");
        };
        const updateTrMark = (parent: Element, value: string | null) => {
          if (value !== null && isTurkishData(parent, value)) {
            if (markedTr.has(parent) || parent.hasAttribute("lang")) return;
            parent.setAttribute("lang", "tr");
            markedTr.add(parent);
          } else if (markedTr.has(parent)) {
            parent.removeAttribute("lang");
            markedTr.delete(parent);
          }
        };

        const doText = (node: Text) => {
          if (printing) return;
          const value = node.nodeValue ?? "";
          if (writtenText.get(node) === value) return;
          const parent = node.parentElement;
          if (!parent || parent.closest(SKIP_TEXT_SELECTOR)) return;
          if (!hasReactFiber(node) && !hasReactFiber(parent)) return waitForReact(node);
          const en = translate(value);
          if (en === null) {
            originalText.delete(node);
            updateTrMark(parent, value);
            return;
          }
          updateTrMark(parent, null);
          originalText.set(node, value);
          writtenText.set(node, en);
          node.nodeValue = en;
        };

        const doAttrs = (el: Element) => {
          if (el.closest(SKIP_ATTR_SELECTOR)) return;
          if (!hasReactFiber(el)) return waitForReact(el);
          const done = writtenAttr.get(el) ?? {};
          for (const name of ATTRS) {
            const value = el.getAttribute(name);
            if (!value || done[name] === value) continue;
            const en = translate(value);
            if (en === null) continue;
            done[name] = en;
            el.setAttribute(name, en);
          }
          writtenAttr.set(el, done);
        };

        const doTree = (node: Node) => {
          if (node.nodeType === Node.TEXT_NODE) return doText(node as Text);
          if (node.nodeType !== Node.ELEMENT_NODE) return;
          const el = node as Element;
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) doText(n as Text);
          if (el.matches(ATTR_SELECTOR)) doAttrs(el);
          el.querySelectorAll(ATTR_SELECTOR).forEach((child) => doAttrs(child));
        };

        function retry() {
          retryTimer = undefined;
          const nodes = [...pending];
          pending.clear();
          for (const node of nodes) {
            if (!node.isConnected) continue;
            tries.set(node, (tries.get(node) ?? 0) + 1);
            if (node.nodeType === Node.TEXT_NODE) doText(node as Text);
            else doAttrs(node as Element);
          }
          if (pending.size === 0) reveal();
        }

        let reverted: Text[] = [];
        onBeforePrint = () => {
          printing = true;
          root.setAttribute("lang", "tr");
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const tr = originalText.get(n);
            if (tr === undefined || n.nodeValue === tr) continue;
            writtenText.set(n, tr);
            n.nodeValue = tr;
            reverted.push(n as Text);
          }
        };
        onAfterPrint = () => {
          printing = false;
          root.setAttribute("lang", "en");
          for (const n of reverted) writtenText.delete(n);
          reverted = [];
          doTree(document.body);
        };
        window.addEventListener("beforeprint", onBeforePrint);
        window.addEventListener("afterprint", onAfterPrint);

        observer = new MutationObserver((records) => {
          for (const r of records) {
            if (r.type === "characterData") doText(r.target as Text);
            else if (r.type === "attributes") doAttrs(r.target as Element);
            else r.addedNodes.forEach(doTree);
          }
        });
        observer.observe(root, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: [...ATTRS],
        });
        doTree(root);
        if (pending.size === 0) reveal();
      })
      .catch(() => reveal());

    return () => {
      cancelled = true;
      translationState.active = false;
      observer?.disconnect();
      if (onBeforePrint) window.removeEventListener("beforeprint", onBeforePrint);
      if (onAfterPrint) window.removeEventListener("afterprint", onAfterPrint);
      window.clearTimeout(hideTimer);
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [locale, isPrintPage]);

  return null;
}
