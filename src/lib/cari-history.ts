export type ContactLike = {
  name?: string | null;
  title?: string | null;
  phone?: string | null;
  landline?: string | null;
  extension?: string | null;
  email?: string | null;
};

const CONTACT_FIELDS: { key: keyof ContactLike; label: string }[] = [
  { key: "title", label: "Ünvan" },
  { key: "phone", label: "Cep" },
  { key: "landline", label: "Sabit" },
  { key: "extension", label: "Dahili" },
  { key: "email", label: "E-posta" },
];

const val = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const shown = (v: unknown) => val(v) || "—";
const keyOf = (c: ContactLike) => val(c.name).toLocaleLowerCase("tr-TR");
const describe = (c: ContactLike) => (val(c.title) ? `${shown(c.name)} (${val(c.title)})` : shown(c.name));

export function diffContacts(oldList: ContactLike[], newList: ContactLike[]): string[] {
  const out: string[] = [];
  const remainingOld = [...oldList];
  const unmatchedNew: { c: ContactLike; index: number }[] = [];

  newList.forEach((c, index) => {
    const i = remainingOld.findIndex((o) => keyOf(o) !== "" && keyOf(o) === keyOf(c));
    if (i === -1) {
      unmatchedNew.push({ c, index });
      return;
    }
    const [o] = remainingOld.splice(i, 1);
    for (const f of CONTACT_FIELDS) {
      if (val(o[f.key]) !== val(c[f.key])) {
        out.push(`${shown(c.name)} — ${f.label}: "${shown(o[f.key])}" -> "${shown(c[f.key])}"`);
      }
    }
  });

  for (const { c, index } of unmatchedNew) {
    const positional = oldList[index];
    const j = positional ? remainingOld.indexOf(positional) : -1;
    if (j !== -1) {
      const [o] = remainingOld.splice(j, 1);
      out.push(`Yetkili adı: "${shown(o.name)}" -> "${shown(c.name)}"`);
      for (const f of CONTACT_FIELDS) {
        if (val(o[f.key]) !== val(c[f.key])) {
          out.push(`${shown(c.name)} — ${f.label}: "${shown(o[f.key])}" -> "${shown(c[f.key])}"`);
        }
      }
    } else {
      out.push(`Yetkili eklendi: ${describe(c)}`);
    }
  }
  for (const o of remainingOld) out.push(`Yetkili çıkarıldı: ${describe(o)}`);
  return out;
}

export type HistoryEntry = {
  userName: string;
  userRole: string;
  action: string;
  date: string;
  changes?: { label: string; old: string; new: string }[];
  notes?: string[];
};

type ActivityRow = { title: string; detail: string | null; createdByName: string | null; createdAt: Date };

function splitCreator(createdByName: string | null): { userName: string; userRole: string } {
  const s = val(createdByName);
  if (!s) return { userName: "Bilinmiyor", userRole: "—" };
  const m = s.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  return m ? { userName: m[1] || "Bilinmiyor", userRole: m[2] } : { userName: s, userRole: "—" };
}

const CHANGE_RE = /^(.+?): "([\s\S]*)" -> "([\s\S]*)"$/;

export function activitiesToHistory(
  rows: ActivityRow[],
  entityCreatedAt: Date | null,
  statusLabel: (s: string) => string,
): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  let hasCreate = false;
  for (const a of rows) {
    const who = splitCreator(a.createdByName);
    const date = a.createdAt.toISOString();
    if (/kart(ı)? oluşturuldu$/i.test(a.title)) {
      hasCreate = true;
      out.push({ ...who, action: "Oluşturdu", date });
    } else if (/kart(ı)? güncellendi$/i.test(a.title)) {
      const changes: HistoryEntry["changes"] = [];
      const notes: string[] = [];
      for (const part of (a.detail ?? "").split(" · ").map((p) => p.trim()).filter(Boolean)) {
        const m = part.match(CHANGE_RE);
        if (m) changes.push({ label: m[1], old: m[2], new: m[3] });
        else notes.push(part);
      }
      out.push({ ...who, action: "Düzenlendi", date, changes, notes });
    } else if (a.title === "Durum güncellendi") {
      out.push({ ...who, action: `Durum: ${statusLabel(val(a.detail))}`, date });
    }
  }
  if (!hasCreate && entityCreatedAt) {
    out.push({ userName: "Bilinmiyor", userRole: "—", action: "Oluşturdu", date: entityCreatedAt.toISOString() });
  }
  return out;
}
