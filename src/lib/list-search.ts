const FOLD: Record<string, string> = { ı: "i", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u", â: "a", î: "i", û: "u" };

export function foldText(s: string): string {
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/[ışçğöüâîû]/g, (ch) => FOLD[ch] ?? ch);
}

export function matchesQuery(q: string, fields: (string | null | undefined)[]): boolean {
  const words = foldText(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = foldText(fields.filter(Boolean).join(" "));
  const compact = hay.replace(/\s+/g, "");
  return words.every((w) => hay.includes(w) || compact.includes(w));
}

export function param(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export function dayStart(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function dayEnd(s: string): Date | null {
  const d = dayStart(s);
  if (!d) return null;
  d.setHours(23, 59, 59, 999);
  return d;
}

export function listTitle(name: string, count: number, limit = 200): string {
  return `${name} · ${count >= limit ? `ilk ${limit}` : count} kayıt`;
}

export function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.map((v) => (v ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
}
