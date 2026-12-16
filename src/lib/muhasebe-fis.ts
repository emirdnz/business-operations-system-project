import { prisma } from "@/lib/prisma";
import { moneyDec } from "@/lib/money";
import { nextFisNo } from "@/lib/sequences";
import { cariIsareti, faturaTipEtiketi, musteriTarafi } from "@/lib/fatura-yonu";
import { voucherPrefix } from "@/app/modul/muhasebe/fisler/voucher-constants";

export type FisSatiri = {
  hesapKodu: string;
  borc: number;
  alacak: number;
  aciklama?: string | null;
};

export type FisGirdi = {
  tarih: Date;
  fisTipi: string;
  kaynakModul: string;
  aciklama?: string | null;
  customerId?: string | null;
  supplierId?: string | null;
  invoiceId?: string | null;
  financialMovementId?: string | null;
  isDemo?: boolean;
  createdById?: string | null;
  satirlar: FisSatiri[];
};

type FisClient = {
  hesapPlani: { findMany: (args: unknown) => Promise<{ kodu: string; calismaDurumu: string }[]> };
  fisBaslik: { create: (args: unknown) => Promise<{ id: string; fisNo: string }> };
  customer: {
    findUnique: (args: unknown) => Promise<{
      muhasebeKodu: string | null;
      companyName: string;
      isExport: boolean;
    } | null>;
  };
  supplier: {
    findUnique: (args: unknown) => Promise<{
      muhasebeKodu: string | null;
      giderHesapKodu: string | null;
      companyName: string;
    } | null>;
  };
  $queryRaw: (...args: unknown[]) => Promise<unknown>;
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function fisToplamlari(satirlar: FisSatiri[]) {
  const borc = round2(satirlar.reduce((s, l) => s + (Number(l.borc) || 0), 0));
  const alacak = round2(satirlar.reduce((s, l) => s + (Number(l.alacak) || 0), 0));
  return { borc, alacak, dengeli: Math.abs(borc - alacak) < 0.01 };
}

export async function createFis(client: FisClient, girdi: FisGirdi) {
  const satirlar = girdi.satirlar
    .map((l) => ({
      hesapKodu: String(l.hesapKodu || "").trim(),
      borc: round2(Number(l.borc) || 0),
      alacak: round2(Number(l.alacak) || 0),
      aciklama: l.aciklama?.trim() || null,
    }))
    .filter((l) => l.hesapKodu && (l.borc > 0 || l.alacak > 0));

  if (satirlar.length < 2) {
    throw new Error("Fiş en az iki satır içermelidir.");
  }

  for (const l of satirlar) {
    if (l.borc > 0 && l.alacak > 0) {
      throw new Error(`Hesap ${l.hesapKodu}: aynı satırda hem borç hem alacak olamaz.`);
    }
  }

  const { borc, alacak, dengeli } = fisToplamlari(satirlar);
  if (!dengeli) {
    throw new Error(`Fiş dengesiz — Borç: ${borc.toFixed(2)} · Alacak: ${alacak.toFixed(2)}`);
  }
  if (borc <= 0) {
    throw new Error("Fiş toplamı sıfır olamaz.");
  }

  const kodlar = [...new Set(satirlar.map((l) => l.hesapKodu))];
  const mevcut = await client.hesapPlani.findMany({
    where: { kodu: { in: kodlar } },
    select: { kodu: true, calismaDurumu: true },
  });
  const mevcutMap = new Map(mevcut.map((h) => [h.kodu, h]));

  const eksik = kodlar.filter((k) => !mevcutMap.has(k));
  if (eksik.length > 0) {
    throw new Error(`Hesap planında bulunmayan hesap kodu: ${eksik.join(", ")}`);
  }
  const pasif = kodlar.filter((k) => mevcutMap.get(k)?.calismaDurumu !== "AKTIF");
  if (pasif.length > 0) {
    throw new Error(`Pasif hesaba fiş kesilemez: ${pasif.join(", ")}`);
  }

  await client.$queryRaw`SELECT 1 AS ok FROM pg_advisory_xact_lock(hashtext('FisBaslik.fisNo'))`;
  const fisNo = await nextFisNo(voucherPrefix(girdi.fisTipi), client);

  return client.fisBaslik.create({
    data: {
      fisNo,
      tarih: girdi.tarih,
      fisTipi: girdi.fisTipi,
      kaynakModul: girdi.kaynakModul,
      aciklama: girdi.aciklama?.trim() || null,
      customerId: girdi.customerId ?? null,
      supplierId: girdi.supplierId ?? null,
      invoiceId: girdi.invoiceId ?? null,
      financialMovementId: girdi.financialMovementId ?? null,
      isDemo: girdi.isDemo ?? false,
      createdById: girdi.createdById ?? null,
      detaylar: {
        create: satirlar.map((l) => ({
          hesapKodu: l.hesapKodu,
          borc: moneyDec(l.borc),
          alacak: moneyDec(l.alacak),
          aciklama: l.aciklama,
        })),
      },
    },
  });
}

export async function createFisStandalone(girdi: FisGirdi) {
  return createFis(prisma as unknown as FisClient, girdi);
}

export type FaturaFisSonucu =
  | { ok: true; fisNo: string }
  | { ok: false; reason: string };

type FaturaGirdi = {
  id: string;
  invoiceNo: string;
  type: string;
  issueDate: Date;
  customerId: string | null;
  supplierId: string | null;
  totalAmount: unknown;
  taxAmount: unknown;
  tevkifatAmount: unknown;
  isDemo: boolean;
  orderNo?: string | null;
  currency?: string | null;
  exchangeRate?: unknown;
};

export async function createFaturaFisi(
  client: FisClient,
  fatura: FaturaGirdi,
  createdById?: string | null,
): Promise<FaturaFisSonucu> {
  if (!["SATIS", "ALIS", "IADE", "FASON_TEVKIFAT"].includes(fatura.type)) {
    return {
      ok: false,
      reason: `${fatura.type} tipi fatura otomatik muhasebeleştirilmez; fişi elle kesilmelidir.`,
    };
  }

  const paraBirimi = (fatura.currency || "TRY").toUpperCase();
  const kur = paraBirimi === "TRY" ? 1 : Number(fatura.exchangeRate ?? 0);
  if (!(kur > 0)) {
    return { ok: false, reason: `Dövizli (${paraBirimi}) faturanın kuru girilmemiş (fatura sayfası › Fatura Özeti › Kur).` };
  }

  const iade = cariIsareti(fatura.type) === -1;
  const tevkifat = round2(round2(Number(fatura.tevkifatAmount ?? 0)) * kur);
  if (iade && tevkifat > 0) {
    return { ok: false, reason: "Tevkifatlı iade faturasının kaydı elle kesilmelidir." };
  }

  const toplam = round2(round2(Number(fatura.totalAmount ?? 0)) * kur);
  const kdv = round2(round2(Number(fatura.taxAmount ?? 0)) * kur);
  const matrah = round2(toplam + tevkifat - kdv);

  if (!(toplam > 0) || matrah < 0 || tevkifat > kdv) {
    return { ok: false, reason: "Fatura tutarları geçersiz." };
  }

  const tutarlar = { toplam, kdv, matrah, tevkifat, iade };
  if (!musteriTarafi(fatura)) {
    return createTedarikciFaturaFisi(client, fatura, tutarlar, createdById);
  }

  if (!fatura.customerId) {
    return { ok: false, reason: "Faturada müşteri bağlantısı yok." };
  }

  const musteri = await client.customer.findUnique({
    where: { id: fatura.customerId },
    select: { muhasebeKodu: true, companyName: true, isExport: true },
  });

  if (!musteri?.muhasebeKodu) {
    return {
      ok: false,
      reason: `${musteri?.companyName ?? "Müşteri"} için muhasebe kodu tanımlı değil (Muhasebe → Cari Hesap Eşleme).`,
    };
  }

  const cariAciklama = `${fatura.invoiceNo}${fatura.orderNo ? ` / ${fatura.orderNo}` : ""}`;
  const satirlar: FisSatiri[] = [];
  if (iade) {
    satirlar.push({ hesapKodu: "610.01", borc: matrah, alacak: 0, aciklama: "Satıştan İadeler" });
    if (kdv > 0) satirlar.push({ hesapKodu: "191.01", borc: kdv, alacak: 0, aciklama: "İndirilecek KDV (iade)" });
    satirlar.push({ hesapKodu: musteri.muhasebeKodu, borc: 0, alacak: toplam, aciklama: cariAciklama });
  } else {
    satirlar.push({ hesapKodu: musteri.muhasebeKodu, borc: toplam, alacak: 0, aciklama: cariAciklama });
    satirlar.push(
      musteri.isExport
        ? { hesapKodu: "601.01", borc: 0, alacak: matrah, aciklama: "Yurtdışı Satışlar (İhracat)" }
        : { hesapKodu: "600.01", borc: 0, alacak: matrah, aciklama: "Yurtiçi Satışlar" },
    );
    const hesaplanan = round2(kdv - tevkifat);
    if (hesaplanan > 0) {
      satirlar.push({ hesapKodu: "391.01", borc: 0, alacak: hesaplanan, aciklama: "Hesaplanan KDV" });
    }
  }

  try {
    const fis = await createFis(client, {
      tarih: fatura.issueDate,
      fisTipi: "MAHSUP",
      kaynakModul: "SATIS",
      aciklama: `${faturaTipEtiketi(fatura)} Faturası ${fatura.invoiceNo}`,
      customerId: fatura.customerId,
      invoiceId: fatura.id,
      isDemo: fatura.isDemo,
      createdById: createdById ?? null,
      satirlar,
    });
    return { ok: true, fisNo: fis.fisNo };
  } catch (error: unknown) {
    return { ok: false, reason: error instanceof Error ? error.message : "Fiş kesilemedi." };
  }
}

async function createTedarikciFaturaFisi(
  client: FisClient,
  fatura: FaturaGirdi,
  tutarlar: { toplam: number; kdv: number; matrah: number; tevkifat: number; iade: boolean },
  createdById?: string | null,
): Promise<FaturaFisSonucu> {
  if (!fatura.supplierId) {
    return { ok: false, reason: "Faturada tedarikçi bağlantısı yok." };
  }

  const tedarikci = await client.supplier.findUnique({
    where: { id: fatura.supplierId },
    select: { muhasebeKodu: true, giderHesapKodu: true, companyName: true },
  });

  const ad = tedarikci?.companyName ?? "Tedarikçi";
  if (!tedarikci?.muhasebeKodu) {
    return {
      ok: false,
      reason: `${ad} için muhasebe kodu tanımlı değil (Muhasebe → Cari Hesap Eşleme).`,
    };
  }
  if (!tedarikci.giderHesapKodu) {
    return {
      ok: false,
      reason: `${ad} için gider/stok hesabı tanımlı değil (Muhasebe → Cari Hesap Eşleme).`,
    };
  }

  const { toplam, kdv, matrah, tevkifat, iade } = tutarlar;
  const satirlar: FisSatiri[] = [];
  if (iade) {
    satirlar.push({ hesapKodu: tedarikci.muhasebeKodu, borc: toplam, alacak: 0, aciklama: fatura.invoiceNo });
    satirlar.push({ hesapKodu: tedarikci.giderHesapKodu, borc: 0, alacak: matrah, aciklama: "Alış iadesi" });
    if (kdv > 0) satirlar.push({ hesapKodu: "391.01", borc: 0, alacak: kdv, aciklama: "Hesaplanan KDV (iade)" });
  } else {
    satirlar.push({ hesapKodu: tedarikci.giderHesapKodu, borc: matrah, alacak: 0, aciklama: fatura.invoiceNo });
    if (kdv > 0) satirlar.push({ hesapKodu: "191.01", borc: kdv, alacak: 0, aciklama: "İndirilecek KDV" });
    satirlar.push({ hesapKodu: tedarikci.muhasebeKodu, borc: 0, alacak: toplam, aciklama: fatura.invoiceNo });
    if (tevkifat > 0) {
      satirlar.push({ hesapKodu: "360.02", borc: 0, alacak: tevkifat, aciklama: "Sorumlu Sıfatıyla Ödenecek KDV" });
    }
  }

  try {
    const fis = await createFis(client, {
      tarih: fatura.issueDate,
      fisTipi: "MAHSUP",
      kaynakModul: "SATINALMA",
      aciklama: `${faturaTipEtiketi(fatura)} Faturası ${fatura.invoiceNo}`,
      supplierId: fatura.supplierId,
      invoiceId: fatura.id,
      isDemo: fatura.isDemo,
      createdById: createdById ?? null,
      satirlar,
    });
    return { ok: true, fisNo: fis.fisNo };
  } catch (error: unknown) {
    return { ok: false, reason: error instanceof Error ? error.message : "Fiş kesilemedi." };
  }
}
