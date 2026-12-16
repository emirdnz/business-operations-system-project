import { MAINTENANCE_PERIOD } from "@/lib/constants";
import type { prisma } from "@/lib/prisma";

const sade = (v: string) =>
  v
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

const KATEGORILER: Record<string, string> = {
  bilisim: "BILISIM",
  yazilim: "YAZILIM",
  arac: "ARAC",
  olcum: "OLCUM",
  mobilya: "MOBILYA",
  makine: "MAKINE",
  makina: "MAKINE",
  uretimmakinesi: "MAKINE",
  uretimmakinesicncvb: "MAKINE",
  kalitekontrol: "KALITE_KONTROL",
  kalitekontrolcihazi: "KALITE_KONTROL",
  diger: "DIGER",
};
export function demirbasKategorisi(v: string): string {
  return KATEGORILER[sade(v)] ?? v;
}

const PERIYOTLAR: Record<string, string> = {
  gunluk: "GUNLUK",
  haftalik: "HAFTALIK",
  aylik: "AYLIK",
  "1aylik": "AYLIK",
  heray: "AYLIK",
  "3aylik": "3AYLIK",
  ucaylik: "3AYLIK",
  "6aylik": "6AYLIK",
  altiaylik: "6AYLIK",
  yillik: "YILLIK",
  "1yillik": "YILLIK",
  "12aylik": "YILLIK",
};
export function bakimPeriyodu(v: string | null | undefined): string | null {
  return PERIYOTLAR[sade(v ?? "")] ?? null;
}

export function bakimPeriyoduEtiketi(v: string): string {
  const kod = bakimPeriyodu(v);
  return MAINTENANCE_PERIOD.find((p) => p.value === kod)?.label ?? v;
}

export function sonrakiBakim(son: Date, periyot: string): Date | null {
  const d = new Date(son);
  const ayEkle = (n: number) => {
    const gun = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(gun, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  };
  switch (bakimPeriyodu(periyot)) {
    case "GUNLUK":
      d.setDate(d.getDate() + 1);
      return d;
    case "HAFTALIK":
      d.setDate(d.getDate() + 7);
      return d;
    case "AYLIK":
      ayEkle(1);
      return d;
    case "3AYLIK":
      ayEkle(3);
      return d;
    case "6AYLIK":
      ayEkle(6);
      return d;
    case "YILLIK":
      ayEkle(12);
      return d;
    default:
      return null;
  }
}

export function demirbasKullanimDisi(status: string): boolean {
  return status === "HURDA" || status === "SATILDI";
}

export function makineAtanabilir(status: string): boolean {
  return status !== "PASIF" && !demirbasKullanimDisi(status);
}

export function makineSecenekleri(machines: { id: string; name: string; model: string; status: string }[]) {
  const hepsi = machines.map((m) => ({
    id: m.id,
    label: `${m.name} ${m.model}`.trim() + (makineAtanabilir(m.status) ? "" : " (pasif)"),
  }));
  return { hepsi, yeni: hepsi.filter((_, i) => makineAtanabilir(machines[i].status)) };
}

type DemirbasAlanlari = {
  code: string;
  name: string;
  brandModel: string | null;
  serialNo: string | null;
  manufactureYear: string | null;
  location: string | null;
  ownership: string | null;
  maintenancePeriod: string | null;
  status: string;
};

export function makineAlanlari(f: DemirbasAlanlari) {
  return {
    code: f.code,
    name: f.name,
    brand: f.brandModel || "",
    serialNo: f.serialNo,
    year: f.manufactureYear,
    location: f.location,
    ownership: f.ownership || "Kendi",
    physicalCondition: f.status === "HURDA" ? "KOTU" : "IYI",
    maintenancePeriod: bakimPeriyodu(f.maintenancePeriod) ?? (f.maintenancePeriod || "YILLIK"),
  };
}

export async function makineParkinaEkle(
  tx: Pick<typeof prisma, "machine">,
  f: DemirbasAlanlari & { purchaseDate?: Date | null },
  isDemo: boolean,
): Promise<boolean> {
  if (await tx.machine.findUnique({ where: { code: f.code }, select: { id: true } })) return false;
  if (await tx.machine.findFirst({ where: { code: f.code, deletedAt: { not: null } }, select: { id: true } })) return false;
  await tx.machine.create({
    data: {
      ...makineAlanlari(f),
      model: "",
      category: "Genel Üretim Makinesi",
      status: demirbasKullanimDisi(f.status) ? "PASIF" : "AKTIF",
      purchaseDate: f.purchaseDate ?? null,
      isDemo,
    },
  });
  return true;
}
