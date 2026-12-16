export const DOC_CATEGORIES = {
  IDENTITY: "IDENTITY",
  CONTRACT: "CONTRACT",
  HEALTH: "HEALTH",
  OTHER: "OTHER",
  CV: "CV",
} as const;

export type DocCategory = (typeof DOC_CATEGORIES)[keyof typeof DOC_CATEGORIES];

export type DocSlotDef = {
  slot: string;
  label: string;
  recommended?: boolean;
  customLabel?: boolean;
  hint?: string;
};

export type DocSectionDef = {
  id: DocCategory;
  title: string;
  icon: "id" | "contract" | "health" | "other";
  slots: DocSlotDef[];
};

export const OZLUK_SECTIONS: DocSectionDef[] = [
  {
    id: DOC_CATEGORIES.IDENTITY,
    title: "Kimlik & Adres",
    icon: "id",
    slots: [
      { slot: "KIMLIK", label: "Kimlik fotokopisi", recommended: true, hint: "Nüfus cüzdanı / T.C. kimlik kartı" },
      { slot: "IKAMETGAH", label: "İkametgâh belgesi", recommended: true, hint: "e-Devlet çıktısı geçerli" },
      { slot: "NUFUS", label: "Nüfus kayıt örneği", hint: "Aile / adres kayıt belgesi" },
      { slot: "FOTO", label: "Vesikalık fotoğraf" },
    ],
  },
  {
    id: DOC_CATEGORIES.CONTRACT,
    title: "Sözleşme & SGK",
    icon: "contract",
    slots: [
      { slot: "IS_SOZLESMESI", label: "İş sözleşmesi", recommended: true, hint: "İmzalı asıl / kopya" },
      { slot: "SGK_GIRIS", label: "SGK işe giriş bildirgesi", recommended: true },
      { slot: "KVKK", label: "KVKK aydınlatma / rıza", recommended: true },
      { slot: "EK_PROTOKOL", label: "Ek protokol / taahhütname" },
    ],
  },
  {
    id: DOC_CATEGORIES.HEALTH,
    title: "Sağlık & İSG",
    icon: "health",
    slots: [
      { slot: "SAGLIK_RAPORU", label: "İşe giriş sağlık raporu", recommended: true },
      { slot: "ISG_EGITIM", label: "İSG eğitim belgesi" },
      { slot: "KKD", label: "KKD teslim tutanağı" },
    ],
  },
  {
    id: DOC_CATEGORIES.OTHER,
    title: "CV, Eğitim & Diğer",
    icon: "other",
    slots: [
      { slot: "CV", label: "Özgeçmiş (CV)", recommended: true },
      { slot: "DIPLOMA", label: "Diploma / öğrenim belgesi" },
      { slot: "ADLI_SICIL", label: "Adli sicil kaydı" },
      { slot: "ASKERLIK", label: "Askerlik durum belgesi", hint: "Erkek personel" },
      { slot: "YABANCI_IZIN", label: "Çalışma izni", hint: "Yabancı uyruklu personel" },
      { slot: "DIGER_1", label: "Diğer belge 1", customLabel: true },
      { slot: "DIGER_2", label: "Diğer belge 2", customLabel: true },
      { slot: "DIGER_3", label: "Diğer belge 3", customLabel: true },
    ],
  },
];

export const ALL_KNOWN_SLOTS = [
  ...OZLUK_SECTIONS.flatMap((s) => s.slots.map((x) => x.slot)),
  "PRIMARY",
  "EXTRA_1",
  "EXTRA_2",
  "EXTRA_3",
] as const;

export const ALL_KNOWN_CATEGORIES = [
  DOC_CATEGORIES.IDENTITY,
  DOC_CATEGORIES.CONTRACT,
  DOC_CATEGORIES.HEALTH,
  DOC_CATEGORIES.OTHER,
  DOC_CATEGORIES.CV,
] as const;

export function normalizeLegacyDoc(doc: {
  category: string;
  slot: string;
  label: string | null;
}): { category: string; slot: string; label: string | null } {
  if (doc.category === "CV" && doc.slot === "PRIMARY") {
    return { category: DOC_CATEGORIES.OTHER, slot: "CV", label: doc.label ?? "Özgeçmiş (CV)" };
  }
  if (doc.category === "CONTRACT" && doc.slot === "PRIMARY") {
    return {
      category: DOC_CATEGORIES.CONTRACT,
      slot: "IS_SOZLESMESI",
      label: doc.label ?? "İş sözleşmesi",
    };
  }
  if (doc.category === "CV" && doc.slot.startsWith("EXTRA_")) {
    const n = doc.slot.replace("EXTRA_", "");
    return {
      category: DOC_CATEGORIES.OTHER,
      slot: `DIGER_${n}`,
      label: doc.label ?? `Diğer belge ${n}`,
    };
  }
  if (doc.category === "CONTRACT" && doc.slot.startsWith("EXTRA_")) {
    const n = doc.slot.replace("EXTRA_", "");
    return {
      category: DOC_CATEGORIES.OTHER,
      slot: `DIGER_${n}`,
      label: doc.label ?? `Diğer belge ${n}`,
    };
  }
  return doc;
}

export function isCvPrimarySlot(category: string, slot: string): boolean {
  return (
    (category === DOC_CATEGORIES.OTHER && slot === "CV") ||
    (category === DOC_CATEGORIES.CV && slot === "PRIMARY")
  );
}

export function isValidPersonelFileUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const u = url.trim();
  if (!u || u === "blob" || u === "undefined" || u === "null") return false;
  return u.startsWith("/uploads/") || u.startsWith("http://") || u.startsWith("https://");
}

export const DOC_SLOTS = ALL_KNOWN_SLOTS;
export type DocSlot = string;
export const EXTRA_SLOTS = ["DIGER_1", "DIGER_2", "DIGER_3"] as const;
export const CATEGORY_META = Object.fromEntries(
  OZLUK_SECTIONS.map((s) => [
    s.id,
    { title: s.title, subtitle: "", primaryLabel: s.slots[0]?.label ?? "", accent: "" },
  ]),
);
