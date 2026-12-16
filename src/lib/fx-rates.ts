export type CurrencyRates = { buy: number; sell: number };

export type FxRates = {
  USD: CurrencyRates;
  EUR: CurrencyRates;
  GBP?: CurrencyRates;
  CHF?: CurrencyRates;
  date: string;
};

export const FX_CODES = ["USD", "EUR", "GBP", "CHF"] as const;
export type FxCode = (typeof FX_CODES)[number];

export type FxBankProvider = "ziraat" | "halkbank";
export type FxSource = "ZIRAAT" | "HALKBANK" | "FINDEKS" | "TCMB" | "FALLBACK";
export type FxRatesExtended = FxRates & {
  source: FxSource;
  sourceLabel: string;
  live: boolean;
  syncedAt: string;
  extraSourceLabels?: Partial<Record<"GBP" | "CHF", string>>;
};

const KUR_BEKLEME_MS = 6000;

let cache: { rates: FxRatesExtended; at: number } | null = null;
const TTL_MS = 5 * 60 * 1000;

const SOURCE_LABELS: Record<FxSource, string> = {
  ZIRAAT: "Ziraat Bankası - Canlı",
  HALKBANK: "Halkbank - Canlı",
  FINDEKS: "Findeks - Canlı",
  TCMB: "TCMB - Referans",
  FALLBACK: "Yedek Kur",
};

function pair(value: number): CurrencyRates {
  return { buy: value, sell: value };
}

function parseTrRate(value: string): number {
  return Number(value.trim().replace(/\./g, "").replace(",", "."));
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function resolveBankProvider(): FxBankProvider {
  const raw = process.env.FX_BANK_PROVIDER?.trim().toLowerCase();
  return raw === "ziraat" ? "ziraat" : "halkbank";
}

export function clearFxRatesCache(): void {
  cache = null;
}

async function fetchZiraatGiseRates(): Promise<Partial<FxRates> | null> {
  try {
    const res = await fetch(
      "https://www.ziraatbank.com.tr/tr/_layouts/15/Ziraat/FaizOranlari/Ajax.aspx/GetDovizKurlari",
      {
        method: "POST",
        headers: {
          Accept: "application/json, text/javascript, */*; q=0.01",
          "Content-Type": "application/json; charset=utf-8",
          Referer: "https://www.ziraatbank.com.tr/tr/fiyatlar-ve-oranlar",
          "User-Agent": "ERP/1.0",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ date: todayIsoDate() }),
        cache: "no-store", signal: AbortSignal.timeout(KUR_BEKLEME_MS),
      },
    );
    if (!res.ok) return null;

    const payload = (await res.json()) as { d?: { Data?: string } };
    const html = payload.d?.Data;
    if (!html) return null;

    const section = html.match(/data-id="rdBranchDoviz"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/i);
    if (!section) return null;

    const tbody = section[1];
    const usd = parseBankTableRow(tbody, "USD");
    const eur = parseBankTableRow(tbody, "EUR");
    if (!usd || !eur) return null;
    const gbp = parseBankTableRow(tbody, "GBP") ?? undefined;
    const chf = parseBankTableRow(tbody, "CHF") ?? undefined;

    return { USD: usd, EUR: eur, GBP: gbp, CHF: chf, date: todayIsoDate() };
  } catch {
    return null;
  }
}

async function fetchHalkbankRates(): Promise<Partial<FxRates> | null> {
  try {
    const res = await fetch("https://webapi.halkbank.com.tr/api/MarketInformation/", {
      headers: {
        Accept: "*/*",
        Origin: "https://www.halkbank.com.tr",
        Referer: "https://www.halkbank.com.tr/",
        "User-Agent": "ERP/1.0",
      },
      cache: "no-store", signal: AbortSignal.timeout(KUR_BEKLEME_MS),
    });
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      data?: {
        lastModifiedDate?: string;
        exchangeItems?: Array<{ name: string; buying: number; selling: number }>;
      };
    };

    const items = payload.data?.exchangeItems ?? [];
    const usdItem = items.find((item) => item.name === "USD");
    const eurItem = items.find((item) => item.name === "EUR");
    if (!usdItem || !eurItem) return null;

    const date = payload.data?.lastModifiedDate?.slice(0, 10) ?? todayIsoDate();
    const opt = (code: string): CurrencyRates | undefined => {
      const it = items.find((item) => item.name === code);
      return it && it.buying > 0 && it.selling > 0 ? { buy: it.buying, sell: it.selling } : undefined;
    };
    return {
      USD: { buy: usdItem.buying, sell: usdItem.selling },
      EUR: { buy: eurItem.buying, sell: eurItem.selling },
      GBP: opt("GBP"),
      CHF: opt("CHF"),
      date,
    };
  } catch {
    return null;
  }
}

function parseBankTableRow(tbody: string, code: string): CurrencyRates | null {
  const row = tbody.match(
    new RegExp(
      `<td[^>]*>\\s*${code}\\s*</td>[\\s\\S]*?<td[^>]*>[\\s\\S]*?</td>[\\s\\S]*?<td[^>]*>([\\d.,]+)</td>[\\s\\S]*?<td[^>]*>([\\d.,]+)</td>`,
      "i",
    ),
  );
  if (!row) return null;
  return { buy: parseTrRate(row[1]), sell: parseTrRate(row[2]) };
}

async function fetchFindeks(): Promise<Partial<FxRates> | null> {
  const url = process.env.FINDEKS_API_URL;
  if (!url) return null;
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(KUR_BEKLEME_MS) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      USD?: number;
      EUR?: number;
      USD_buy?: number;
      USD_sell?: number;
      EUR_buy?: number;
      EUR_sell?: number;
      date?: string;
    };
    if (!data.USD || !data.EUR) return null;
    return {
      USD: {
        buy: data.USD_buy ?? data.USD,
        sell: data.USD_sell ?? data.USD,
      },
      EUR: {
        buy: data.EUR_buy ?? data.EUR,
        sell: data.EUR_sell ?? data.EUR,
      },
      date: data.date ?? todayIsoDate(),
    };
  } catch {
    return null;
  }
}

async function fetchTcmb(): Promise<Partial<FxRates> | null> {
  try {
    const res = await fetch("https://www.tcmb.gov.tr/kurlar/today.xml", {
      cache: "no-store", signal: AbortSignal.timeout(KUR_BEKLEME_MS),
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const usd = parseTcmbPair(xml, "USD");
    const eur = parseTcmbPair(xml, "EUR");
    const dateMatch = xml.match(/Tarih="([^"]+)"/);
    if (!usd || !eur) return null;
    return {
      USD: usd,
      EUR: eur,
      GBP: parseTcmbPair(xml, "GBP") ?? undefined,
      CHF: parseTcmbPair(xml, "CHF") ?? undefined,
      date: dateMatch?.[1] ?? todayIsoDate(),
    };
  } catch {
    return null;
  }
}

function parseTcmbPair(xml: string, code: string): CurrencyRates | null {
  const block = xml.match(
    new RegExp(`<Currency[^>]*Kod="${code}"[^>]*>[\\s\\S]*?<\\/Currency>`, "i"),
  );
  if (!block) return null;
  const buyMatch = block[0].match(/<ForexBuying>([\d.]+)<\/ForexBuying>/);
  const sellMatch = block[0].match(/<ForexSelling>([\d.]+)<\/ForexSelling>/);
  if (!buyMatch || !sellMatch) return null;
  return { buy: Number(buyMatch[1]), sell: Number(sellMatch[1]) };
}

function toExtended(
  partial: Partial<FxRates>,
  source: FxSource,
  syncedAt: string,
  live: boolean,
): FxRatesExtended | null {
  if (!partial.USD || !partial.EUR || !partial.date) return null;
  return {
    USD: partial.USD,
    EUR: partial.EUR,
    GBP: partial.GBP,
    CHF: partial.CHF,
    date: partial.date,
    source,
    sourceLabel: SOURCE_LABELS[source],
    live,
    syncedAt,
  };
}

async function fetchFromBank(provider: FxBankProvider): Promise<FxRatesExtended | null> {
  const syncedAt = new Date().toISOString();
  if (provider === "halkbank") {
    const rates = await fetchHalkbankRates();
    return rates ? toExtended(rates, "HALKBANK", syncedAt, true) : null;
  }
  const rates = await fetchZiraatGiseRates();
  return rates ? toExtended(rates, "ZIRAAT", syncedAt, true) : null;
}

export async function fetchFxRates(options?: { refresh?: boolean }): Promise<FxRatesExtended> {
  if (!options?.refresh && cache && Date.now() - cache.at < TTL_MS) return cache.rates;

  const syncedAt = new Date().toISOString();
  const preferred = resolveBankProvider();
  const fallbackBank: FxBankProvider = preferred === "ziraat" ? "halkbank" : "ziraat";

  const primary = await fetchFromBank(preferred);
  if (primary) {
    const rates = await fillMissingFromTcmb(primary);
    cache = { rates, at: Date.now() };
    return rates;
  }

  const secondary = await fetchFromBank(fallbackBank);
  if (secondary) {
    const rates = await fillMissingFromTcmb(secondary);
    cache = { rates, at: Date.now() };
    return rates;
  }

  const tcmb = await fetchTcmb();
  if (tcmb?.USD && tcmb.EUR) {
    const rates =
      toExtended(tcmb, "TCMB", syncedAt, false) ??
      ({
        USD: tcmb.USD,
        EUR: tcmb.EUR,
        GBP: tcmb.GBP,
        CHF: tcmb.CHF,
        date: tcmb.date!,
        source: "TCMB",
        sourceLabel: SOURCE_LABELS.TCMB,
        live: false,
        syncedAt,
      } satisfies FxRatesExtended);
    cache = { rates, at: Date.now() };
    return rates;
  }

  const fallback: FxRatesExtended = {
    USD: pair(34.5),
    EUR: pair(37.2),
    date: todayIsoDate(),
    source: "FALLBACK",
    sourceLabel: SOURCE_LABELS.FALLBACK,
    live: false,
    syncedAt,
  };
  cache = { rates: fallback, at: Date.now() };
  return fallback;
}

export async function fetchTcmbRates(): Promise<{ USD: number; EUR: number; date: string }> {
  const r = await fetchFxRates();
  return { USD: r.USD.sell, EUR: r.EUR.sell, date: r.date };
}

async function fillMissingFromTcmb(rates: FxRatesExtended): Promise<FxRatesExtended> {
  if (rates.GBP && rates.CHF) return rates;
  const tcmb = await fetchTcmb();
  const tcmbLabel = `${SOURCE_LABELS.TCMB}${tcmb?.date ? ` · ${tcmb.date}` : ""}`;
  const extra: Partial<Record<"GBP" | "CHF", string>> = {};
  if (!rates.GBP && tcmb?.GBP) extra.GBP = tcmbLabel;
  if (!rates.CHF && tcmb?.CHF) extra.CHF = tcmbLabel;
  return {
    ...rates,
    GBP: rates.GBP ?? tcmb?.GBP,
    CHF: rates.CHF ?? tcmb?.CHF,
    ...(Object.keys(extra).length ? { extraSourceLabels: extra } : {}),
  };
}

export function getFxSourceLabel(source: FxSource): string {
  return SOURCE_LABELS[source];
}
