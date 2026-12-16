export const DEFAULT_NOTE_TAGS = ["Hassas tolerans isteniyor", "İrsaliyede sipariş no yazılsın"];

export const MAX_NOTE_TAGS = 12;
export const MAX_NOTE_TAG_LENGTH = 60;

export function normalizeNoteTag(raw: string): string | null {
  const t = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE_TAG_LENGTH).trim();
  return t || null;
}

const tagKey = (t: string) => t.toLocaleLowerCase("tr-TR");

export function uniqueNoteTags(tags: string[], limit = Infinity): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = normalizeNoteTag(raw);
    if (!t || seen.has(tagKey(t))) continue;
    seen.add(tagKey(t));
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

export function parseNoteTagsJson(value: FormDataEntryValue | null): string[] | undefined {
  if (value === null) return undefined;
  try {
    const arr: unknown = JSON.parse(String(value));
    if (!Array.isArray(arr)) return [];
    return uniqueNoteTags(arr.filter((x): x is string => typeof x === "string"), MAX_NOTE_TAGS);
  } catch {
    return [];
  }
}
