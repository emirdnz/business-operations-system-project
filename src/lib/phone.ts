export type PhoneParts = {
  country: string;
  area: string;
  number: string;
  exact: boolean;
};

export const DEFAULT_COUNTRY = "90";

export const COMMON_COUNTRIES: { code: string; name: string }[] = [
  { code: "90", name: "Türkiye" },
  { code: "49", name: "Almanya" },
  { code: "1", name: "ABD / Kanada" },
  { code: "44", name: "İngiltere" },
  { code: "33", name: "Fransa" },
  { code: "39", name: "İtalya" },
  { code: "31", name: "Hollanda" },
  { code: "47", name: "Norveç" },
  { code: "52", name: "Meksika" },
  { code: "65", name: "Singapur" },
  { code: "86", name: "Çin" },
  { code: "971", name: "BAE" },
  { code: "966", name: "Suudi Arabistan" },
  { code: "7", name: "Rusya" },
  { code: "994", name: "Azerbaycan" },
  { code: "359", name: "Bulgaristan" },
  { code: "40", name: "Romanya" },
  { code: "34", name: "İspanya" },
  { code: "48", name: "Polonya" },
  { code: "81", name: "Japonya" },
  { code: "82", name: "Güney Kore" },
  { code: "91", name: "Hindistan" },
];

export const OTHER_COUNTRIES: { code: string; name: string }[] = [
  { code: "54", name: "Arjantin" },
  { code: "61", name: "Avustralya" },
  { code: "43", name: "Avusturya" },
  { code: "973", name: "Bahreyn" },
  { code: "32", name: "Belçika" },
  { code: "55", name: "Brezilya" },
  { code: "420", name: "Çekya" },
  { code: "45", name: "Danimarka" },
  { code: "213", name: "Cezayir" },
  { code: "63", name: "Filipinler" },
  { code: "212", name: "Fas" },
  { code: "995", name: "Gürcistan" },
  { code: "27", name: "Güney Afrika" },
  { code: "852", name: "Hong Kong" },
  { code: "62", name: "Endonezya" },
  { code: "98", name: "İran" },
  { code: "353", name: "İrlanda" },
  { code: "972", name: "İsrail" },
  { code: "46", name: "İsveç" },
  { code: "41", name: "İsviçre" },
  { code: "351", name: "Portekiz" },
  { code: "380", name: "Ukrayna" },
  { code: "964", name: "Irak" },
  { code: "962", name: "Ürdün" },
  { code: "30", name: "Yunanistan" },
  { code: "36", name: "Macaristan" },
  { code: "60", name: "Malezya" },
  { code: "20", name: "Mısır" },
  { code: "64", name: "Yeni Zelanda" },
  { code: "234", name: "Nijerya" },
  { code: "92", name: "Pakistan" },
  { code: "974", name: "Katar" },
  { code: "965", name: "Kuveyt" },
  { code: "961", name: "Lübnan" },
  { code: "218", name: "Libya" },
  { code: "968", name: "Umman" },
  { code: "66", name: "Tayland" },
  { code: "886", name: "Tayvan" },
  { code: "216", name: "Tunus" },
  { code: "84", name: "Vietnam" },
].sort((a, b) => a.name.localeCompare(b.name, "tr"));

export const ALL_COUNTRIES = [...COMMON_COUNTRIES, ...OTHER_COUNTRIES];

const KNOWN_CODES = new Set(ALL_COUNTRIES.map((c) => c.code));

export function countryLabel(c: { code: string; name: string }): string {
  return `${c.name} (+${c.code})`;
}

export function isKnownCountry(code: string): boolean {
  return KNOWN_CODES.has(code);
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");

const TR_NATIONAL = /^[2-58]\d{9}$/;

function empty(): PhoneParts {
  return { country: DEFAULT_COUNTRY, area: "", number: "", exact: true };
}

function unparsed(raw: string): PhoneParts {
  return { country: DEFAULT_COUNTRY, area: "", number: raw, exact: false };
}

function knownPrefix(digits: string): string | null {
  for (const len of [3, 2, 1]) {
    const p = digits.slice(0, len);
    if (p.length === len && KNOWN_CODES.has(p)) return p;
  }
  return null;
}

function fromCompact(country: string, rest: string, raw: string): PhoneParts {
  if (country === "90") {
    const national = rest.startsWith("0") ? rest.slice(1) : rest;
    if (TR_NATIONAL.test(national)) {
      return { country, area: national.slice(0, 3), number: national.slice(3), exact: true };
    }
    return unparsed(raw);
  }
  return { country, area: "", number: rest, exact: true };
}

export function parsePhone(value: string | null | undefined): PhoneParts {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return empty();

  const tokens = raw.replace(/[().\-/]/g, " ").split(/\s+/).filter(Boolean);
  const first = tokens[0] ?? "";

  const intl = first.startsWith("+") || /^00\d/.test(raw);
  if (intl) {
    const head = first.startsWith("+") ? digitsOnly(first) : digitsOnly(first).slice(2);
    const headIsCode = first.startsWith("+") ? /^\+\d{0,3}$/.test(first) : /^00\d{1,3}$/.test(first);
    if (headIsCode && tokens.length >= 3 && /^\d{1,5}$/.test(tokens[1]) && tokens.slice(2).every((t) => /^\d+$/.test(t))) {
      return { country: head, area: tokens[1], number: tokens.slice(2).join(""), exact: true };
    }
    const all = digitsOnly(raw.replace(/^\s*(\+|00)/, ""));
    if (/[^\d\s+().\-/]/.test(raw)) return unparsed(raw);
    if (headIsCode && tokens.length === 2) {
      const rest = digitsOnly(tokens[1]);
      if (head === "90") {
        const tr = fromCompact("90", rest, raw);
        if (tr.exact) return tr;
      }
      return { country: head, area: "", number: rest, exact: true };
    }
    const cc = knownPrefix(all);
    if (cc) return fromCompact(cc, all.slice(cc.length), raw);
    return unparsed(raw);
  }

  if (/[^\d\s+().\-/]/.test(raw)) return unparsed(raw);
  const digits = digitsOnly(raw);
  const national = digits.startsWith("0") ? digits.slice(1) : digits;
  if (TR_NATIONAL.test(national)) {
    return { country: "90", area: national.slice(0, 3), number: national.slice(3), exact: true };
  }
  if (digits.startsWith("90") && TR_NATIONAL.test(digits.slice(2))) {
    return { country: "90", area: digits.slice(2, 5), number: digits.slice(5), exact: true };
  }
  return unparsed(raw);
}

function groupNumber(country: string, number: string): string {
  if (country !== "90") return number;
  return [number.slice(0, 3), number.slice(3, 5), number.slice(5, 7), number.slice(7)].filter(Boolean).join(" ");
}

const KEEPS_LEADING_ZERO = new Set(["39", "378", "379"]);

export function composePhone(p: { country: string; area: string; number: string }): string {
  const country = digitsOnly(p.country ?? "").slice(0, 3);
  const areaDigits = digitsOnly(p.area);
  const area = (KEEPS_LEADING_ZERO.has(country) ? areaDigits : areaDigits.replace(/^0+/, "")).slice(0, 5);
  const number = digitsOnly(p.number).slice(0, 14);
  if (!area && !number) return "";
  return [`+${country}`, area, groupNumber(country, number)].filter(Boolean).join(" ");
}

export function validatePhone(value: string | null | undefined): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  const p = parsePhone(raw);
  if (!p.exact) return "Telefon anlaşılamadı. Ülke kodu, alan kodu ve numarayı ayrı kutulara girin.";
  if (!p.area && !p.number) return null;
  if (!/^\d{1,3}$/.test(p.country)) return "Ülke kodu 1-3 rakam olmalı.";
  if (!p.area) return "Alan kodu boş olamaz (örn. 212 ya da 532).";
  if (!/^\d{1,5}$/.test(p.area)) return "Alan kodu 1-5 rakam olmalı.";
  if (!p.number) return "Numara boş olamaz.";
  if (!/^\d{4,10}$/.test(p.number)) return "Numara 4-10 rakam olmalı.";
  const total = p.area.length + p.number.length;
  if (total < 6 || total > 14) return "Alan kodu ile numara toplam 6-14 rakam olmalı.";
  if (p.country === "90" && (p.area.length !== 3 || p.number.length !== 7)) {
    return "Türkiye numarasında alan kodu 3, numara 7 rakam olmalı (örn. 532 123 45 67).";
  }
  return null;
}

export function formatPhone(value: string | null | undefined): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  const p = parsePhone(raw);
  if (!p.exact || !p.area) return raw;
  return composePhone(p) || raw;
}

export function phoneTelHref(value: string | null | undefined): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  const p = parsePhone(raw);
  if (!p.exact) return raw.replace(/[^\d+]/g, "");
  return `+${p.country}${p.area}${p.number}`;
}

export function normalizePhone(value: string | null | undefined): string | undefined {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return undefined;
  const p = parsePhone(raw);
  if (!p.exact) return raw;
  return composePhone(p) || undefined;
}
