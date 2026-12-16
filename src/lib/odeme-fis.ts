import { moneyNum, type MoneyInput } from "@/lib/money";
import { createFis, type FisSatiri } from "@/lib/muhasebe-fis";

export const KASA_HESABI = "100.01";
export const BANKA_HESABI = "102.01";
export const KUR_KARI_HESABI = "646.01";
export const KUR_ZARARI_HESABI = "656.01";

const EVRAK_HESABI: Record<"GELIR" | "GIDER", Record<"CEK" | "SENET", string>> = {
  GELIR: { CEK: "101.01", SENET: "121.01" },
  GIDER: { CEK: "103.01", SENET: "321.01" },
};

export type OdemeHareketi = {
  id: string;
  direction: string;
  method: string;
  category: string | null;
  settled: boolean;
  amount: MoneyInput;
  currency: string | null;
  bankAccountId: string | null;
  customerId: string | null;
  supplierId: string | null;
  invoiceId: string | null;
  ciroKaynakId: string | null;
  exchangeRate: MoneyInput;
  date: Date;
  description: string | null;
  isDemo: boolean;
};

export type OdemeFisSonucu = { ok: true; fisNo: string | null } | { ok: false; reason: string };

type OdemeFisClient = {
  fisBaslik: {
    findMany: (args: unknown) => Promise<{ detaylar: { hesapKodu: string; borc: MoneyInput; alacak: MoneyInput }[] }[]>;
  };
  customer: { findUnique: (args: unknown) => Promise<{ muhasebeKodu: string | null; companyName: string } | null> };
  supplier: { findUnique: (args: unknown) => Promise<{ muhasebeKodu: string | null; companyName: string } | null> };
  invoice: { findUnique: (args: unknown) => Promise<{ exchangeRate: MoneyInput; invoiceNo: string } | null> };
  financialMovement: { findUnique: (args: unknown) => Promise<OdemeHareketi | null> };
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function ekle(m: Map<string, number>, kod: string, net: number) {
  m.set(kod, (m.get(kod) ?? 0) + net);
}

function aracHesabi(mv: OdemeHareketi): { kod: string } | { hata: string } | null {
  const kasaYaDaBanka = mv.bankAccountId ? BANKA_HESABI : KASA_HESABI;
  switch (mv.method) {
    case "NAKIT":
      return { kod: kasaYaDaBanka };
    case "BANKA":
    case "KART":
      return { kod: BANKA_HESABI };
    case "CEK":
    case "SENET": {
      if (mv.category === "Karşılıksız") return null;
      if (mv.settled) return { kod: kasaYaDaBanka };
      const yon = mv.direction === "GIDER" ? "GIDER" : "GELIR";
      return { kod: EVRAK_HESABI[yon][mv.method] };
    }
    case "CIRO_CEK":
      return { kod: EVRAK_HESABI.GELIR.CEK };
    case "CIRO_SENET":
      return { kod: EVRAK_HESABI.GELIR.SENET };
    default:
      return { hata: `"${mv.method}" yöntemli ödeme otomatik muhasebeleşmez; fişi elle kesilmelidir.` };
  }
}

async function cariHesabi(client: OdemeFisClient, mv: OdemeHareketi): Promise<{ kod: string } | { hata: string }> {
  const musteriOnce = mv.direction !== "GIDER";
  const sira: ("customer" | "supplier")[] = musteriOnce ? ["customer", "supplier"] : ["supplier", "customer"];
  for (const tur of sira) {
    const id = tur === "customer" ? mv.customerId : mv.supplierId;
    if (!id) continue;
    const cari = await client[tur].findUnique({
      where: { id },
      select: { muhasebeKodu: true, companyName: true },
    });
    if (!cari?.muhasebeKodu) {
      return {
        hata: `${cari?.companyName ?? "Cari"} için muhasebe kodu tanımlı değil (Muhasebe → Cari Hesap Eşleme).`,
      };
    }
    return { kod: cari.muhasebeKodu };
  }
  return { hata: "Ödemede cari bağlantısı yok." };
}

export async function syncOdemeFisi(
  client: OdemeFisClient,
  mv: OdemeHareketi,
  opts: { silindi: boolean; olay: string; createdById?: string | null },
): Promise<OdemeFisSonucu> {
  const fisler = await client.fisBaslik.findMany({
    where: { financialMovementId: mv.id },
    select: { detaylar: { select: { hesapKodu: true, borc: true, alacak: true } } },
  });
  const dahaOnceFislendi = fisler.length > 0;
  const yazili = new Map<string, number>();
  for (const f of fisler) {
    for (const d of f.detaylar) ekle(yazili, d.hesapKodu, moneyNum(d.borc) - moneyNum(d.alacak));
  }

  const vazgec = (reason: string): OdemeFisSonucu => {
    if (dahaOnceFislendi) throw new Error(`Muhasebe kaydı güncellenemedi, işlem yapılmadı: ${reason}`);
    return { ok: false, reason };
  };

  if (mv.ciroKaynakId && !opts.silindi && !dahaOnceFislendi) {
    const kaynak = await client.financialMovement.findUnique({ where: { id: mv.ciroKaynakId } });
    if (!kaynak) return vazgec("Ciro edilen evrak bulunamadı.");
    const giris = await syncOdemeFisi(client, kaynak, { silindi: false, olay: "Tahsilat", createdById: opts.createdById });
    if (!giris.ok) return vazgec(giris.reason);
  }

  const hedef = new Map<string, number>();
  const arac = opts.silindi ? null : aracHesabi(mv);
  if (arac && "hata" in arac) return vazgec(arac.hata);
  if (arac) {
    const paraBirimi = (mv.currency || "TRY").toUpperCase();
    let odemeKuru = 1;
    let cariKuru = 1;
    if (paraBirimi !== "TRY") {
      odemeKuru = moneyNum(mv.exchangeRate);
      if (!(odemeKuru > 0)) {
        return vazgec(`Dövizli (${paraBirimi}) ödemenin kuru girilmemiş; fişi elle kesilmelidir.`);
      }
      cariKuru = odemeKuru;
      if (mv.invoiceId) {
        const fatura = await client.invoice.findUnique({
          where: { id: mv.invoiceId },
          select: { exchangeRate: true, invoiceNo: true },
        });
        cariKuru = moneyNum(fatura?.exchangeRate);
        if (!(cariKuru > 0)) {
          return vazgec(`${fatura?.invoiceNo ?? "Fatura"} için kur girilmemiş (fatura sayfası › Fatura Özeti › Kur).`);
        }
      }
    }
    const cari = await cariHesabi(client, mv);
    if ("hata" in cari) return vazgec(cari.hata);
    const aracTutari = round2(moneyNum(mv.amount) * odemeKuru);
    const cariTutari = round2(moneyNum(mv.amount) * cariKuru);
    const kazanc = round2(mv.direction === "GIDER" ? cariTutari - aracTutari : aracTutari - cariTutari);
    if (mv.direction === "GIDER") {
      ekle(hedef, cari.kod, cariTutari);
      ekle(hedef, arac.kod, -aracTutari);
    } else {
      ekle(hedef, arac.kod, aracTutari);
      ekle(hedef, cari.kod, -cariTutari);
    }
    if (kazanc > 0) ekle(hedef, KUR_KARI_HESABI, -kazanc);
    else if (kazanc < 0) ekle(hedef, KUR_ZARARI_HESABI, -kazanc);
  }

  const satirAciklamasi = mv.description?.trim() || null;
  const satirlar: FisSatiri[] = [];
  for (const kod of new Set([...hedef.keys(), ...yazili.keys()])) {
    const fark = round2((hedef.get(kod) ?? 0) - (yazili.get(kod) ?? 0));
    if (Math.abs(fark) < 0.005) continue;
    satirlar.push(
      fark > 0
        ? { hesapKodu: kod, borc: fark, alacak: 0, aciklama: satirAciklamasi }
        : { hesapKodu: kod, borc: 0, alacak: -fark, aciklama: satirAciklamasi },
    );
  }
  if (satirlar.length === 0) return { ok: true, fisNo: null };
  satirlar.sort((a, b) => b.borc - a.borc);

  const nakit = (kod: string) => kod === KASA_HESABI || kod === BANKA_HESABI;
  const nakitGiris = satirlar.some((s) => nakit(s.hesapKodu) && s.borc > 0);
  const nakitCikis = satirlar.some((s) => nakit(s.hesapKodu) && s.alacak > 0);
  const fisTipi = nakitGiris && !nakitCikis ? "TAHSILAT" : nakitCikis && !nakitGiris ? "TEDIYE" : "MAHSUP";

  try {
    const fis = await createFis(client as never, {
      tarih: dahaOnceFislendi ? new Date() : mv.date,
      fisTipi,
      kaynakModul: "FINANS",
      aciklama: satirAciklamasi ? `${opts.olay} — ${satirAciklamasi}` : opts.olay,
      customerId: mv.customerId,
      supplierId: mv.supplierId,
      financialMovementId: mv.id,
      isDemo: mv.isDemo,
      createdById: opts.createdById ?? null,
      satirlar,
    });
    return { ok: true, fisNo: fis.fisNo };
  } catch (error: unknown) {
    return vazgec(error instanceof Error ? error.message : "Fiş kesilemedi.");
  }
}
