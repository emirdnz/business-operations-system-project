"use server";

import { z } from "zod";
import { gunBasiUtc } from "@/lib/gun-araligi";
import { prisma as db } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { moneyDec } from "@/lib/money";
import { formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { nextDekontNo } from "@/lib/sequences";
import { createFis, createFisStandalone, type FisSatiri } from "@/lib/muhasebe-fis";

const MUHASEBE_ROLES = FINANCE_ROLES;

const hesapKoduAlani = z
  .string()
  .trim()
  .min(1, "Hesap kodu zorunlu.")
  .max(FIELD_LIMITS.CODE, `Hesap kodu en fazla ${FIELD_LIMITS.CODE} karakter olabilir.`);

const tutarAlani = z.coerce
  .number()
  .min(0, "Tutar negatif olamaz.")
  .max(FIELD_LIMITS.MONEY, "Tutar çok büyük.")
  .refine(Number.isFinite, "Geçerli bir tutar giriniz.");

const tarihAlani = z.coerce
  .date()
  .refine((d) => !Number.isNaN(d.getTime()), "Geçerli bir tarih giriniz.")
  .refine(
    (d) => d.getUTCFullYear() >= 1900 && d.getUTCFullYear() <= 2100,
    "Tarih 1900–2100 aralığında olmalıdır.",
  );

const MAX_FIS_SATIRI = 500;

const createHesapSchema = z.object({
  kodu: hesapKoduAlani,
  adi: z.string().trim().min(1, "Hesap adı zorunlu.").max(FIELD_LIMITS.NAME, `Hesap adı en fazla ${FIELD_LIMITS.NAME} karakter olabilir.`),
  anaHesapKodu: z.string().trim().max(FIELD_LIMITS.CODE).nullish(),
  bakiyeKarakteri: z.enum(["BORC", "ALACAK", "CIFT"]),
});

const createDevirFisiSchema = z.object({
  tarih: tarihAlani,
  detaylar: z
    .array(z.object({ hesapKodu: hesapKoduAlani, borc: tutarAlani, alacak: tutarAlani }))
    .min(1, "En az bir fiş satırı gerekli.")
    .max(MAX_FIS_SATIRI, `Bir fişte en fazla ${MAX_FIS_SATIRI} satır olabilir.`),
  aciklama: z.string().trim().max(FIELD_LIMITS.DESCRIPTION).optional(),
});

const createMaasTahakkukSchema = z.object({
  tarih: tarihAlani,
  aciklama: z.string().trim().max(FIELD_LIMITS.DESCRIPTION).optional(),
  brutUcretToplam: tutarAlani,
  sgkIsverenPayi: tutarAlani,
  issizlikIsverenPayi: tutarAlani,
  gelirVergisi: tutarAlani,
  damgaVergisi: tutarAlani,
  sgkIsciPayi: tutarAlani,
  issizlikIsciPayi: tutarAlani,
  netOdenen: tutarAlani,
});

const createDekontSchema = z.object({
  tarih: tarihAlani,
  tip: z.enum(["BORC_DEKONTU", "ALACAK_DEKONTU"]),
  customerId: z.string().trim().max(FIELD_LIMITS.CODE).nullish(),
  supplierId: z.string().trim().max(FIELD_LIMITS.CODE).nullish(),
  tutar: tutarAlani.refine((n) => n > 0, "Dekont tutarı sıfırdan büyük olmalıdır."),
  paraBirimi: z.string().trim().max(3, "Para birimi kodu en fazla 3 karakter.").optional(),
  aciklama: z.string().trim().max(FIELD_LIMITS.DESCRIPTION).optional(),
  karsiHesapKodu: hesapKoduAlani,
});

function normalizeAnaHesapKodu(kodu: string, ana: string | null | undefined): string | null {
  const temiz = ana?.trim() || null;
  if (!temiz || temiz === kodu) return null;
  return temiz;
}

export async function createHesap(data: {
  kodu: string;
  adi: string;
  anaHesapKodu?: string | null;
  bakiyeKarakteri: "BORC" | "ALACAK" | "CIFT";
}) {
  await requireRole([...MUHASEBE_ROLES]);
  const kontrol = createHesapSchema.safeParse(data);
  if (!kontrol.success) return { success: false, error: formatZodError(kontrol.error) };
  data = kontrol.data;
  try {
    const kodu = data.kodu.trim();

    const existing = await db.hesapPlani.findUnique({ where: { kodu } });
    if (existing) {
      return { success: false, error: "Bu hesap kodu zaten kullanımda." };
    }

    const hesap = await db.hesapPlani.create({
      data: {
        kodu,
        adi: data.adi,
        anaHesapKodu: normalizeAnaHesapKodu(kodu, data.anaHesapKodu),
        bakiyeKarakteri: data.bakiyeKarakteri,
      },
    });
    revalidatePath("/modul/muhasebe");
    revalidatePath("/modul/muhasebe/hesap-plani");
    return { success: true, data: hesap };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Bilinmeyen hata" };
  }
}

export async function createDevirFisi(data: {
  tarih: Date;
  detaylar: { hesapKodu: string; borc: number; alacak: number }[];
  aciklama?: string;
}) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);
  const kontrol = createDevirFisiSchema.safeParse(data);
  if (!kontrol.success) return { success: false, error: formatZodError(kontrol.error) };
  data = kontrol.data;
  try {
    const kodlar = [...new Set(data.detaylar.map((d) => d.hesapKodu.trim()).filter(Boolean))];
    const hesaplar = await db.hesapPlani.findMany({
      where: { kodu: { in: kodlar } },
      select: { kodu: true, adi: true, bakiyeKarakteri: true },
    });
    const hesapMap = new Map(hesaplar.map((h) => [h.kodu, h]));

    for (const d of data.detaylar) {
      const kodu = d.hesapKodu.trim();
      const hesap = hesapMap.get(kodu);
      if (!hesap) {
        throw new Error(`Hesap planında bulunmayan hesap kodu: ${kodu}`);
      }

      const prefix = kodu.substring(0, 1);
      if (prefix === "6" || prefix === "7") {
        throw new Error(`${kodu} — Gelir ve gider hesapları (6xx, 7xx) devredilemez.`);
      }

      if (hesap.bakiyeKarakteri === "BORC" && d.alacak > 0) {
        throw new Error(`${kodu} (${hesap.adi}) borç karakterli bir hesap — alacak kalanı veremez.`);
      }
      if (hesap.bakiyeKarakteri === "ALACAK" && d.borc > 0) {
        throw new Error(`${kodu} (${hesap.adi}) alacak karakterli bir hesap — borç kalanı veremez.`);
      }
    }

    const fis = await createFisStandalone({
      tarih: data.tarih,
      fisTipi: "DEVIR",
      kaynakModul: "MUHASEBE",
      aciklama: data.aciklama || "Açılış/Devir Fişi",
      isDemo: demo.isDemo,
      createdById: session?.id ?? null,
      satirlar: data.detaylar.map((d) => ({
        hesapKodu: d.hesapKodu,
        borc: d.borc,
        alacak: d.alacak,
      })),
    });

    revalidatePath("/modul/muhasebe");
    revalidatePath("/modul/muhasebe/mizan");
    return { success: true, data: fis };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Bilinmeyen hata" };
  }
}

export async function createMaasTahakkuk(data: {
  tarih: Date;
  aciklama?: string;
  brutUcretToplam: number;
  sgkIsverenPayi: number;
  issizlikIsverenPayi: number;
  gelirVergisi: number;
  damgaVergisi: number;
  sgkIsciPayi: number;
  issizlikIsciPayi: number;
  netOdenen: number;
}) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);
  const kontrol = createMaasTahakkukSchema.safeParse(data);
  if (!kontrol.success) return { success: false, error: formatZodError(kontrol.error) };
  data = kontrol.data;
  try {
    const satirlar: FisSatiri[] = [
      { hesapKodu: "770.01", borc: data.brutUcretToplam, alacak: 0, aciklama: "Brüt Ücretler" },
      {
        hesapKodu: "770.02",
        borc: data.sgkIsverenPayi + data.issizlikIsverenPayi,
        alacak: 0,
        aciklama: "SGK İşveren Payları",
      },
      {
        hesapKodu: "360.01",
        borc: 0,
        alacak: data.gelirVergisi + data.damgaVergisi,
        aciklama: "Ödenecek Vergi ve Fonlar",
      },
      {
        hesapKodu: "361.01",
        borc: 0,
        alacak:
          data.sgkIsciPayi + data.issizlikIsciPayi + data.sgkIsverenPayi + data.issizlikIsverenPayi,
        aciklama: "Ödenecek Sosyal Güvenlik Kesintileri",
      },
      { hesapKodu: "335.01", borc: 0, alacak: data.netOdenen, aciklama: "Personele Borçlar (Net Ücret)" },
    ];

    const fis = await createFisStandalone({
      tarih: data.tarih,
      fisTipi: "TAHAKKUK",
      kaynakModul: "IK",
      aciklama: data.aciklama || "Maaş Tahakkuku",
      isDemo: demo.isDemo,
      createdById: session?.id ?? null,
      satirlar,
    });

    revalidatePath("/modul/muhasebe");
    revalidatePath("/modul/muhasebe/mizan");
    revalidatePath("/modul/maas-avans");
    return { success: true, data: fis };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Bilinmeyen hata" };
  }
}

export async function createDekont(data: {
  tarih: Date;
  tip: "BORC_DEKONTU" | "ALACAK_DEKONTU";
  customerId?: string | null;
  supplierId?: string | null;
  tutar: number;
  paraBirimi?: string;
  aciklama?: string;
  karsiHesapKodu: string;
}) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);
  const kontrol = createDekontSchema.safeParse(data);
  if (!kontrol.success) return { success: false, error: formatZodError(kontrol.error) };
  data = kontrol.data;
  try {
    const karsiHesapKodu = data.karsiHesapKodu.trim();

    let cariHesapKodu = "";
    if (data.customerId) {
      const c = await db.customer.findFirst({
        where: { id: data.customerId, deletedAt: null, isDemo: demo.isDemo },
        select: { muhasebeKodu: true, companyName: true },
      });
      if (!c) throw new Error("Müşteri bulunamadı.");
      if (!c.muhasebeKodu) throw new Error(`${c.companyName} için muhasebe kodu tanımlı değil.`);
      cariHesapKodu = c.muhasebeKodu;
    } else if (data.supplierId) {
      const s = await db.supplier.findFirst({
        where: { id: data.supplierId, deletedAt: null, isDemo: demo.isDemo },
        select: { muhasebeKodu: true, companyName: true },
      });
      if (!s) throw new Error("Tedarikçi bulunamadı.");
      if (!s.muhasebeKodu) throw new Error(`${s.companyName} için muhasebe kodu tanımlı değil.`);
      cariHesapKodu = s.muhasebeKodu;
    } else {
      throw new Error("Müşteri veya tedarikçi seçmelisiniz.");
    }

    const sonuc = await db.$transaction(async (tx) => {
      const dekontNo = await nextDekontNo(tx);

      const dekont = await tx.dekont.create({
        data: {
          dekontNo,
          tarih: data.tarih,
          tip: data.tip,
          customerId: data.customerId ?? null,
          supplierId: data.supplierId ?? null,
          tutar: moneyDec(data.tutar),
          paraBirimi: data.paraBirimi || "TRY",
          karsiHesapKodu,
          aciklama: data.aciklama ?? null,
          isDemo: demo.isDemo,
        },
      });

      const satirlar: FisSatiri[] =
        data.tip === "BORC_DEKONTU"
          ? [
              { hesapKodu: cariHesapKodu, borc: data.tutar, alacak: 0, aciklama: `Dekont: ${dekontNo}` },
              { hesapKodu: karsiHesapKodu, borc: 0, alacak: data.tutar, aciklama: `Dekont: ${dekontNo}` },
            ]
          : [
              { hesapKodu: karsiHesapKodu, borc: data.tutar, alacak: 0, aciklama: `Dekont: ${dekontNo}` },
              { hesapKodu: cariHesapKodu, borc: 0, alacak: data.tutar, aciklama: `Dekont: ${dekontNo}` },
            ];

      const fis = await createFis(tx as never, {
        tarih: data.tarih,
        fisTipi: "MAHSUP",
        kaynakModul: "FINANS",
        aciklama: `Dekont: ${dekontNo}${data.aciklama ? ` — ${data.aciklama}` : ""}`,
        customerId: data.customerId ?? null,
        supplierId: data.supplierId ?? null,
        isDemo: demo.isDemo,
        createdById: session?.id ?? null,
        satirlar,
      });

      return { dekont, fis };
    });

    revalidatePath("/modul/finans");
    revalidatePath("/modul/muhasebe");
    revalidatePath("/modul/muhasebe/mizan");
    return { success: true, data: sonuc };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Bilinmeyen hata" };
  }
}

function ustHesapKodlari(
  kodu: string,
  hesapMap: Map<string, { anaHesapKodu: string | null }>,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>([kodu]);

  let cur = hesapMap.get(kodu)?.anaHesapKodu ?? null;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    out.push(cur);
    cur = hesapMap.get(cur)?.anaHesapKodu ?? null;
  }

  let code = kodu;
  let dot = code.lastIndexOf(".");
  while (dot > 0) {
    code = code.slice(0, dot);
    if (!seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
    dot = code.lastIndexOf(".");
  }

  return out;
}

export async function getMizan(baslangic: Date, bitis: Date) {
  const { session } = await requireRole([...MUHASEBE_ROLES]);
  const demo = demoFilter(session);
  try {
    const araligiBasi = gunBasiUtc(baslangic);
    const araligiSonu = gunBasiUtc(bitis, 1);

    const detaylar = await db.fisDetay.findMany({
      where: {
        fisBaslik: {
          deletedAt: null,
          isDemo: demo.isDemo,
          tarih: { gte: araligiBasi, lt: araligiSonu },
        },
      },
      select: { hesapKodu: true, borc: true, alacak: true },
    });

    const tumHesaplar = await db.hesapPlani.findMany({
      select: { kodu: true, adi: true, anaHesapKodu: true },
    });
    const hesapMap = new Map(tumHesaplar.map((h) => [h.kodu, h]));

    type Satir = {
      hesapKodu: string;
      adi: string;
      seviye: number;
      borc: number;
      alacak: number;
      bakiyeBorc: number;
      bakiyeAlacak: number;
    };
    const mizan = new Map<string, Satir>();

    function satirAl(kodu: string): Satir {
      let s = mizan.get(kodu);
      if (!s) {
        s = {
          hesapKodu: kodu,
          adi: hesapMap.get(kodu)?.adi ?? "Üst Hesap",
          seviye: kodu.split(".").length - 1,
          borc: 0,
          alacak: 0,
          bakiyeBorc: 0,
          bakiyeAlacak: 0,
        };
        mizan.set(kodu, s);
      }
      return s;
    }

    for (const d of detaylar) {
      const borc = Number(d.borc);
      const alacak = Number(d.alacak);

      const kendi = satirAl(d.hesapKodu);
      kendi.borc += borc;
      kendi.alacak += alacak;

      for (const ust of ustHesapKodlari(d.hesapKodu, hesapMap)) {
        const u = satirAl(ust);
        u.borc += borc;
        u.alacak += alacak;
      }
    }

    const mizanList = [...mizan.values()].filter((m) => m.borc > 0 || m.alacak > 0);

    for (const m of mizanList) {
      const fark = m.borc - m.alacak;
      m.bakiyeBorc = fark > 0 ? fark : 0;
      m.bakiyeAlacak = fark < 0 ? -fark : 0;
    }

    mizanList.sort((a, b) => a.hesapKodu.localeCompare(b.hesapKodu, "tr"));

    const kebirler = mizanList.filter((m) => m.seviye === 0);
    const genelToplam = {
      borc: kebirler.reduce((s, m) => s + m.borc, 0),
      alacak: kebirler.reduce((s, m) => s + m.alacak, 0),
      bakiyeBorc: kebirler.reduce((s, m) => s + m.bakiyeBorc, 0),
      bakiyeAlacak: kebirler.reduce((s, m) => s + m.bakiyeAlacak, 0),
    };

    return { success: true, data: mizanList, genelToplam };
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Bilinmeyen hata" };
  }
}

