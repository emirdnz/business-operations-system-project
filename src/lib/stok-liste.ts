import { foldText, matchesQuery } from "@/lib/list-search";

export type EslesmeTuru = "MUSTERI" | "TEDARIKCI";

export type EslesmeSatiri = {
  id: string;
  tur: EslesmeTuru;
  cariId: string;
  ad: string;
  kod: string;
  pasif: boolean;
};

export type EslesmeOzeti = {
  musteri: number;
  tedarikci: number;
  ilk: string[];
};

export type EslesmeKaydi = {
  id: string;
  materialId: string;
  customerId: string | null;
  supplierId: string | null;
  customerPartCode: string;
  customer: { companyName: string; status: string } | null;
  supplier: { companyName: string; status: string } | null;
};

const SIRALA = new Intl.Collator("tr");

export function eslesmeSatirlari(kayitlar: EslesmeKaydi[]): EslesmeSatiri[] {
  const out: EslesmeSatiri[] = [];
  for (const k of kayitlar) {
    const tedarikci = k.supplierId != null;
    const cari = tedarikci ? k.supplier : k.customer;
    const cariId = tedarikci ? k.supplierId : k.customerId;
    if (!cari || !cariId) continue;
    out.push({
      id: k.id,
      tur: tedarikci ? "TEDARIKCI" : "MUSTERI",
      cariId,
      ad: cari.companyName,
      kod: k.customerPartCode,
      pasif: cari.status === "PASIF",
    });
  }
  return out.sort((a, b) => SIRALA.compare(a.ad, b.ad));
}

export function eslesmeleriGrupla(kayitlar: EslesmeKaydi[]): Map<string, EslesmeSatiri[]> {
  const grup = new Map<string, EslesmeKaydi[]>();
  for (const k of kayitlar) {
    const l = grup.get(k.materialId);
    if (l) l.push(k);
    else grup.set(k.materialId, [k]);
  }
  const out = new Map<string, EslesmeSatiri[]>();
  for (const [id, l] of grup) out.set(id, eslesmeSatirlari(l));
  return out;
}

export function eslesmeOzetle(satirlar: EslesmeSatiri[] | undefined): EslesmeOzeti {
  if (!satirlar || satirlar.length === 0) return { musteri: 0, tedarikci: 0, ilk: [] };
  let musteri = 0;
  for (const s of satirlar) if (s.tur === "MUSTERI") musteri++;
  return { musteri, tedarikci: satirlar.length - musteri, ilk: satirlar.slice(0, 2).map((s) => s.ad) };
}

export type StokDurumu = "kritik" | "yeterli" | "sifir" | "eksi";

export const stokKritikMi = (m: { criticalLevel: number; currentStock: number }) =>
  m.criticalLevel > 0 && m.currentStock <= m.criticalLevel;

export const stokEksiMi = (m: { currentStock: number }) => m.currentStock < -0.0001;

export const STOK_ACILIS = { referenceType: "ACILIS", note: "Kart açılış stoğu" } as const;

export type StokSuzgec = {
  q: string;
  kategori: string;
  hammadde: string;
  durum: string;
  eslesme: string;
  cari: string;
};

type MalzemeAlani = {
  id: string;
  code: string;
  name: string;
  category: string;
  partyProductCode: string | null;
  rawMaterial: string | null;
  currentStock: number;
  criticalLevel: number;
};

export function gorunenHammadde(m: { category: string; rawMaterial: string | null }): string | null {
  return (m.category === "URUN" || m.category === "HAMMADDE") && m.rawMaterial ? m.rawMaterial : null;
}

export const cariAnahtari = (tur: EslesmeTuru, id: string) => `${tur}:${id}`;

export function stokSuz<M extends MalzemeAlani>(
  malzemeler: M[],
  eslesmeler: Map<string, EslesmeSatiri[]>,
  f: StokSuzgec,
  etiket: { hammadde: (v: string) => string; kategori: (v: string) => string },
): M[] {
  return malzemeler.filter((m) => {
    const parcalar = eslesmeler.get(m.id);
    const ham = gorunenHammadde(m);

    if (f.kategori && m.category !== f.kategori) return false;
    if (f.hammadde && ham !== f.hammadde) return false;
    if (f.durum === "kritik" && !stokKritikMi(m)) return false;
    if (f.durum === "sifir" && !(m.currentStock <= 0)) return false;
    if (f.durum === "eksi" && !stokEksiMi(m)) return false;
    if (f.durum === "yeterli" && (stokKritikMi(m) || m.currentStock <= 0)) return false;
    if (f.eslesme === "var" && !parcalar?.length) return false;
    if (f.eslesme === "yok" && parcalar?.length) return false;
    if (f.cari && !parcalar?.some((p) => cariAnahtari(p.tur, p.cariId) === f.cari)) return false;

    if (f.q) {
      const alanlar: (string | null)[] = [
        m.code,
        m.name,
        m.partyProductCode,
        ham,
        ham ? etiket.hammadde(ham) : null,
        etiket.kategori(m.category),
      ];
      if (parcalar) for (const p of parcalar) alanlar.push(p.ad, p.kod);
      if (!matchesQuery(f.q, alanlar)) return false;
    }
    return true;
  });
}

export function eslesmeAra(satirlar: EslesmeSatiri[], q: string): EslesmeSatiri[] {
  if (!foldText(q).trim()) return satirlar;
  return satirlar.filter((s) => matchesQuery(q, [s.ad, s.kod]));
}
