export type QuotePartyType = "MUSTERI" | "TEDARIKCI";

export type CariPartyOption = {
  id: string;
  partyType: QuotePartyType;
  companyName: string;
  code: string;
  paymentTermDays: number;
  contactName: string | null;
  contacts?: { id: string; name: string; title: string | null; isDefault: boolean }[];
};

export function cariPartyKey(partyType: QuotePartyType, id: string): string {
  return `${partyType}:${id}`;
}

export function parseCariPartyKey(key: string): { partyType: QuotePartyType; id: string } | null {
  const [partyType, ...rest] = key.split(":");
  const id = rest.join(":");
  if ((partyType !== "MUSTERI" && partyType !== "TEDARIKCI") || !id) return null;
  return { partyType, id };
}

export function quotePartyName(quote: {
  partyType?: string | null;
  customer?: { companyName: string; code?: string } | null;
  supplier?: { companyName: string; code?: string } | null;
}): string {
  if (quote.partyType === "TEDARIKCI") return quote.supplier?.companyName ?? "—";
  return quote.customer?.companyName ?? quote.supplier?.companyName ?? "—";
}

export function quotePartyCode(quote: {
  partyType?: string | null;
  customer?: { code?: string } | null;
  supplier?: { code?: string } | null;
}): string {
  if (quote.partyType === "TEDARIKCI") return quote.supplier?.code ?? "";
  return quote.customer?.code ?? quote.supplier?.code ?? "";
}

export const PARTY_BADGE: Record<QuotePartyType, { label: string; className: string }> = {
  MUSTERI: {
    label: "Müşteri",
    className: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  },
  TEDARIKCI: {
    label: "Tedarikçi",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  },
};

export type CariPartySource = {
  id: string;
  code: string;
  companyName: string;
  paymentTermDays?: number;
  contactName?: string | null;
  contacts?: CariPartyOption["contacts"];
};

export function buildCariPartyList(
  customers: CariPartySource[],
  suppliers: CariPartySource[],
): CariPartyOption[] {
  return [
    ...customers.map((c) => ({
      id: c.id,
      partyType: "MUSTERI" as const,
      companyName: c.companyName,
      code: c.code,
      paymentTermDays: c.paymentTermDays ?? 30,
      contactName: c.contactName ?? null,
      contacts: c.contacts,
    })),
    ...suppliers.map((s) => ({
      id: s.id,
      partyType: "TEDARIKCI" as const,
      companyName: s.companyName,
      code: s.code,
      paymentTermDays: s.paymentTermDays ?? 30,
      contactName: s.contactName ?? null,
      contacts: s.contacts,
    })),
  ].sort((a, b) => a.companyName.localeCompare(b.companyName, "tr"));
}

export function normalizeCariSearch(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function matchesCariSearch(party: CariPartyOption, query: string): boolean {
  const q = normalizeCariSearch(query);
  if (!q) return true;
  const name = normalizeCariSearch(party.companyName);
  const code = normalizeCariSearch(party.code);
  return name.includes(q) || code.includes(q);
}

export function legacyTurkishPartyValue(party: CariPartyOption): string {
  const label = party.partyType === "MUSTERI" ? "MÜŞTERİ" : "TEDARİKÇİ";
  return `${label}_${party.id}`;
}

export function parseLegacyTurkishPartyValue(value: string): { partyType: QuotePartyType; id: string } | null {
  if (value.startsWith("MÜŞTERİ_")) return { partyType: "MUSTERI", id: value.slice("MÜŞTERİ_".length) };
  if (value.startsWith("TEDARİKÇİ_")) return { partyType: "TEDARIKCI", id: value.slice("TEDARİKÇİ_".length) };
  return null;
}
