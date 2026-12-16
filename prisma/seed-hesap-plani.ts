import { PrismaClient } from "@prisma/client";

type Hesap = {
  kodu: string;
  adi: string;
  anaHesapKodu: string | null;
  bakiyeKarakteri: "BORC" | "ALACAK" | "CIFT";
};

const HESAPLAR: Hesap[] = [
  { kodu: "100", adi: "Kasa", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "100.01", adi: "TL Kasası", anaHesapKodu: "100", bakiyeKarakteri: "BORC" },
  { kodu: "102", adi: "Bankalar", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "102.01", adi: "TL Banka Hesapları", anaHesapKodu: "102", bakiyeKarakteri: "BORC" },
  { kodu: "101", adi: "Alınan Çekler", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "101.01", adi: "Portföydeki Çekler", anaHesapKodu: "101", bakiyeKarakteri: "BORC" },
  { kodu: "103", adi: "Verilen Çekler ve Ödeme Emirleri (-)", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "103.01", adi: "Verilen Çekler", anaHesapKodu: "103", bakiyeKarakteri: "ALACAK" },
  { kodu: "120", adi: "Alıcılar", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "121", adi: "Alacak Senetleri", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "121.01", adi: "Portföydeki Senetler", anaHesapKodu: "121", bakiyeKarakteri: "BORC" },
  { kodu: "153", adi: "Ticari Mallar", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "191", adi: "İndirilecek KDV", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "191.01", adi: "İndirilecek KDV %20", anaHesapKodu: "191", bakiyeKarakteri: "BORC" },

  { kodu: "253", adi: "Tesis, Makine ve Cihazlar", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "257", adi: "Birikmiş Amortismanlar", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },

  { kodu: "320", adi: "Satıcılar", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "321", adi: "Borç Senetleri", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "321.01", adi: "Verilen Borç Senetleri", anaHesapKodu: "321", bakiyeKarakteri: "ALACAK" },
  { kodu: "335", adi: "Personele Borçlar", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "335.01", adi: "Net Ücret Borçları", anaHesapKodu: "335", bakiyeKarakteri: "ALACAK" },
  { kodu: "360", adi: "Ödenecek Vergi ve Fonlar", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "360.01", adi: "Gelir ve Damga Vergisi", anaHesapKodu: "360", bakiyeKarakteri: "ALACAK" },
  { kodu: "360.02", adi: "Sorumlu Sıfatıyla Ödenecek KDV", anaHesapKodu: "360", bakiyeKarakteri: "ALACAK" },
  { kodu: "361", adi: "Ödenecek Sosyal Güvenlik Kesintileri", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "361.01", adi: "SGK Primleri", anaHesapKodu: "361", bakiyeKarakteri: "ALACAK" },
  { kodu: "391", adi: "Hesaplanan KDV", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "391.01", adi: "Hesaplanan KDV %20", anaHesapKodu: "391", bakiyeKarakteri: "ALACAK" },

  { kodu: "500", adi: "Sermaye", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "580", adi: "Geçmiş Yıllar Zararları", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "590", adi: "Dönem Net Kârı", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "591", adi: "Dönem Net Zararı", anaHesapKodu: null, bakiyeKarakteri: "BORC" },

  { kodu: "600", adi: "Yurtiçi Satışlar", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "600.01", adi: "Mamul Satışları", anaHesapKodu: "600", bakiyeKarakteri: "ALACAK" },
  { kodu: "601", adi: "Yurtdışı Satışlar", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "601.01", adi: "Mamul İhracatı", anaHesapKodu: "601", bakiyeKarakteri: "ALACAK" },
  { kodu: "610", adi: "Satıştan İadeler", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "610.01", adi: "Satıştan İadeler", anaHesapKodu: "610", bakiyeKarakteri: "BORC" },
  { kodu: "620", adi: "Satılan Mamuller Maliyeti", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "646", adi: "Kambiyo Kârları", anaHesapKodu: null, bakiyeKarakteri: "ALACAK" },
  { kodu: "646.01", adi: "Kur Farkı Gelirleri", anaHesapKodu: "646", bakiyeKarakteri: "ALACAK" },
  { kodu: "656", adi: "Kambiyo Zararları (-)", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "656.01", adi: "Kur Farkı Giderleri", anaHesapKodu: "656", bakiyeKarakteri: "BORC" },

  { kodu: "770", adi: "Genel Yönetim Giderleri", anaHesapKodu: null, bakiyeKarakteri: "BORC" },
  { kodu: "770.01", adi: "Brüt Ücretler", anaHesapKodu: "770", bakiyeKarakteri: "BORC" },
  { kodu: "770.02", adi: "SGK İşveren Payları", anaHesapKodu: "770", bakiyeKarakteri: "BORC" },
  { kodu: "770.03", adi: "Diğer Genel Yönetim Giderleri", anaHesapKodu: "770", bakiyeKarakteri: "BORC" },
];

export async function seedHesapPlani(prisma: PrismaClient): Promise<{ eklenen: number; atlanan: number }> {
  let eklenen = 0;
  let atlanan = 0;

  for (const h of HESAPLAR) {
    const mevcut = await prisma.hesapPlani.findUnique({ where: { kodu: h.kodu } });
    if (mevcut) {
      atlanan++;
      continue;
    }
    await prisma.hesapPlani.create({
      data: {
        kodu: h.kodu,
        adi: h.adi,
        anaHesapKodu: h.anaHesapKodu,
        bakiyeKarakteri: h.bakiyeKarakteri,
        calismaDurumu: "AKTIF",
      },
    });
    eklenen++;
  }

  return { eklenen, atlanan };
}

if (/seed-hesap-plani\.[cm]?[tj]s$/.test(process.argv[1] ?? "")) {
  const prisma = new PrismaClient();
  seedHesapPlani(prisma)
    .then(({ eklenen, atlanan }) =>
      console.log(`Chart of accounts ready: ${eklenen} added, ${atlanan} already there.`),
    )
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
