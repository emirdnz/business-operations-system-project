const GECISLER: Record<string, Record<string, string[]>> = {
  GELIR: {
    "Portföyde": ["Tahsil Edildi", "Ciro Edildi", "Karşılıksız"],
    "Ciro Edildi": ["Portföyde", "Karşılıksız"],
    "Tahsil Edildi": ["Portföyde"],
    "Karşılıksız": ["Portföyde", "Tahsil Edildi"],
  },
  GIDER: {
    "Beklemede": ["Ödendi", "Karşılıksız"],
    "Ödendi": ["Beklemede"],
    "Karşılıksız": ["Beklemede", "Ödendi"],
  },
};

export const KAPANIS_DURUMLARI = ["Tahsil Edildi", "Ödendi"];

export function baslangicDurumu(direction: string) {
  return direction === "GIDER" ? "Beklemede" : "Portföyde";
}

export function sonrakiDurumlar(direction: string, mevcut: string | null): string[] {
  const yon = direction === "GIDER" ? "GIDER" : "GELIR";
  const baslangic = baslangicDurumu(yon);
  const tablo = GECISLER[yon];

  const anahtar = mevcut || baslangic;
  if (tablo[anahtar]) return tablo[anahtar];

  return [baslangic, ...tablo[baslangic].filter((d) => d !== anahtar)];
}
