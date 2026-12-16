"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { moneyDec } from "@/lib/money";
import { reqStr, optStr, nonNegNum, dateReq, formatZodError } from "@/lib/validation";
import { FIELD_LIMITS } from "@/lib/field-limits";
import { bakimPeriyoduEtiketi, demirbasKategorisi, demirbasKullanimDisi, makineAlanlari, makineParkinaEkle } from "@/lib/makine-demirbas";

const fixtureSchema = z.object({
  code: reqStr("Varlık kodu zorunludur.", 1, FIELD_LIMITS.CODE),
  name: reqStr("Ekipman adı zorunludur.", 1, FIELD_LIMITS.NAME),
  category: reqStr("Kategori zorunludur.", 1, FIELD_LIMITS.SHORT),
  serialNo: optStr(FIELD_LIMITS.SHORT),
  purchaseDate: dateReq("Edinim tarihi zorunludur."),
  purchasePrice: nonNegNum(FIELD_LIMITS.MONEY),
  status: optStr(FIELD_LIMITS.SHORT),
  brandModel: optStr(FIELD_LIMITS.NAME),
  manufactureYear: optStr(10),
  location: optStr(FIELD_LIMITS.NAME),
  ownership: optStr(FIELD_LIMITS.SHORT),
  workingStatus: optStr(FIELD_LIMITS.SHORT),
  quantity: nonNegNum(FIELD_LIMITS.QTY),
  unit: optStr(FIELD_LIMITS.SHORT),
  depreciationRate: z.coerce
    .number()
    .min(0, "Amortisman oranı negatif olamaz.")
    .max(FIELD_LIMITS.PERCENT, `Amortisman oranı en fazla %${FIELD_LIMITS.PERCENT} olabilir.`)
    .optional(),
  maintenancePeriod: optStr(FIELD_LIMITS.SHORT),
  responsible: optStr(FIELD_LIMITS.NAME),
});

function fixtureInput(formData: FormData) {
  const al = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" && v.trim() ? v : undefined;
  };
  return {
    code: al("code"),
    name: al("name"),
    category: al("category"),
    serialNo: al("serialNo"),
    purchaseDate: al("purchaseDate"),
    purchasePrice: al("purchasePrice") ?? "0",
    status: al("status") ?? "AKTIF",
    brandModel: al("brandModel"),
    manufactureYear: al("manufactureYear"),
    location: al("location"),
    ownership: al("ownership") ?? "Kendi",
    workingStatus: al("workingStatus") ?? "Aktif",
    quantity: al("quantity") ?? "1",
    unit: al("unit") ?? "adet",
    depreciationRate: al("depreciationRate"),
    maintenancePeriod: al("maintenancePeriod"),
    responsible: al("responsible"),
  };
}

export async function createFixture(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(editRolesForModule("demirbas"));
  const scope = demoFilter(session);

  const parsed = fixtureSchema.safeParse(fixtureInput(formData));
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };

  const {
    code, name, category, purchaseDate: purchaseDateRaw, purchasePrice: purchasePriceRaw,
    quantity: quantityRaw,
  } = parsed.data;
  const depreciationRateRaw = parsed.data.depreciationRate ?? null;
  const serialNo = parsed.data.serialNo ?? null;
  const brandModel = parsed.data.brandModel ?? null;
  const manufactureYear = parsed.data.manufactureYear ?? null;
  const location = parsed.data.location ?? null;
  const maintenancePeriod = parsed.data.maintenancePeriod ?? null;
  const responsible = parsed.data.responsible ?? null;
  const status = parsed.data.status ?? "AKTIF";
  const ownership = parsed.data.ownership ?? "Kendi";
  const workingStatus = parsed.data.workingStatus ?? "Aktif";
  const unit = parsed.data.unit ?? "adet";

  try {
    const existing = await prisma.fixture.findFirst({
      where: { code, deletedAt: null },
    });
    if (existing) {
      return { ok: false, error: "Bu varlık kodu zaten kullanılıyor." };
    }

    const purchaseDate = new Date(purchaseDateRaw);

    const alanlar = {
      code,
      name,
      category,
      serialNo,
      purchaseDate,
      purchasePrice: moneyDec(purchasePriceRaw),
      status,
      brandModel,
      manufactureYear,
      location,
      ownership,
      workingStatus,
      quantity: quantityRaw,
      unit,
      depreciationRate: depreciationRateRaw,
      maintenancePeriod,
      responsible,
    };
    await prisma.$transaction(async (tx) => {
      await tx.fixture.create({ data: { ...alanlar, isDemo: scope.isDemo } });
      if (category === "MAKINE") await makineParkinaEkle(tx, alanlar, scope.isDemo);
    });

    revalidatePath("/modul/demirbas");
    revalidatePath("/modul/makine-bakim");
    return { ok: true };
  } catch (err) {
    console.error("createFixture error:", err);
    return { ok: false, error: "Demirbaş kaydedilirken bir hata oluştu." };
  }
}

export async function updateFixture(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(editRolesForModule("demirbas"));
  const scope = demoFilter(session);

  const parsed = fixtureSchema.safeParse(fixtureInput(formData));
  if (!parsed.success) return { ok: false, error: formatZodError(parsed.error) };

  const {
    code, name, category, purchaseDate: purchaseDateRaw, purchasePrice: purchasePriceRaw,
    quantity: quantityRaw,
  } = parsed.data;
  const depreciationRateRaw = parsed.data.depreciationRate ?? null;
  const serialNo = parsed.data.serialNo ?? null;
  const brandModel = parsed.data.brandModel ?? null;
  const manufactureYear = parsed.data.manufactureYear ?? null;
  const location = parsed.data.location ?? null;
  const maintenancePeriod = parsed.data.maintenancePeriod ?? null;
  const responsible = parsed.data.responsible ?? null;
  const status = parsed.data.status ?? "AKTIF";
  const ownership = parsed.data.ownership ?? "Kendi";
  const workingStatus = parsed.data.workingStatus ?? "Aktif";
  const unit = parsed.data.unit ?? "adet";

  try {
    const existing = await prisma.fixture.findFirst({
      where: { code, id: { not: id }, deletedAt: null },
    });
    if (existing) {
      return { ok: false, error: "Bu varlık kodu başka bir demirbaş tarafından kullanılıyor." };
    }

    const purchaseDate = new Date(purchaseDateRaw);

    const currentFixture = await prisma.fixture.findFirst({
      where: { id, isDemo: scope.isDemo, deletedAt: null }
    });

    if (!currentFixture) return { ok: false, error: "Demirbaş bulunamadı." };

    const alanlar = {
      code,
      name,
      category,
      serialNo,
      purchaseDate,
      purchasePrice: moneyDec(purchasePriceRaw),
      status,
      brandModel,
      manufactureYear,
      location,
      ownership,
      workingStatus,
      quantity: quantityRaw,
      unit,
      depreciationRate: depreciationRateRaw,
      maintenancePeriod,
      responsible,
    };

    const hata = await prisma.$transaction(async (tx): Promise<string | null> => {
      const makine = await tx.machine.findUnique({ where: { code: currentFixture.code } });
      const eskidenParkta = currentFixture.category === "MAKINE" && !demirbasKullanimDisi(currentFixture.status);
      const parkta = category === "MAKINE" && !demirbasKullanimDisi(status);

      if (makine) {
        if (code !== makine.code) {
          const dolu =
            (await tx.machine.findUnique({ where: { code }, select: { id: true } })) ??
            (await tx.machine.findFirst({ where: { code, deletedAt: { not: null } }, select: { id: true } }));
          if (dolu) return `"${code}" kodu Makine Parkı'nda başka bir makineye ait. Farklı bir kod verin.`;
        }
        await tx.machine.update({ where: { id: makine.id }, data: category === "MAKINE" ? makineAlanlari(alanlar) : { code } });
      } else if (category === "MAKINE") {
        await makineParkinaEkle(tx, alanlar, scope.isDemo);
      }

      if (makine && eskidenParkta && !parkta && makine.status !== "PASIF") {
        const gun = new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
        const dusme =
          category !== "MAKINE"
            ? `Demirbaş kategorisi "${category}" olarak değiştirildiği için parktan düşürüldü (${gun}).`
            : `Demirbaşta "${status === "SATILDI" ? "Satıldı" : "Hurda"}" işaretlendiği için parktan düşürüldü (${gun}).`;
        await tx.machine.update({
          where: { id: makine.id },
          data: { status: "PASIF", notes: makine.notes ? `${makine.notes}\n${dusme}` : dusme },
        });
      } else if (makine && !eskidenParkta && parkta && makine.status === "PASIF") {
        await tx.machine.update({ where: { id: makine.id }, data: { status: "AKTIF" } });
      }

      await tx.fixture.update({ where: { id }, data: alanlar });
      return null;
    });
    if (hata) return { ok: false, error: hata };

    revalidatePath("/modul/demirbas");
    revalidatePath("/modul/makine-bakim");
    return { ok: true };
  } catch (err) {
    console.error("updateFixture error:", err);
    return { ok: false, error: "Demirbaş güncellenirken bir hata oluştu." };
  }
}

 
export async function importFixturesFromExcel(data: any[]): Promise<{ ok: boolean; error?: string; count?: number }> {
  const { session } = await requireRole(editRolesForModule("demirbas"));
  const scope = demoFilter(session);

  if (!data || !Array.isArray(data) || data.length === 0) {
    return { ok: false, error: "İçe aktarılacak veri bulunamadı." };
  }

  try {
    const bugun = new Date().toISOString().slice(0, 10);
    const metin = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v).trim();
      return s || undefined;
    };

    const fixturesToCreate = data.map((row, i) => {
      const aday = {
        code: metin(row["Varlık Kodu"]),
        name: metin(row["Ekipman Adı"] || row["Cihaz/Ürün"] || row["Eşya"]),
        category: demirbasKategorisi(metin(row["Kategori"]) ?? "DIGER"),
        brandModel: metin(row["Marka/Model"]),
        serialNo: metin(row["Seri No"] || row["Seri No/License"]),
        manufactureYear: metin(row["Yıl"]),
        location: metin(row["Lokasyon"]),
        ownership: metin(row["Mülkiyet"]) ?? "Kendi",
        workingStatus: metin(row["Çalışma Durumu"]) ?? "Aktif",
        quantity: metin(row["Adet"]) ?? "1",
        unit: metin(row["Birim"]) ?? "adet",
        purchasePrice: metin(row["Birim Maliyet (TRY)"]) ?? "0",
        depreciationRate: metin(row["Amortisman Oranı (%)"]),
        maintenancePeriod: metin(row["Bakım Periyodu"]),
        responsible: metin(row["Sorumlu"]),
        purchaseDate: bugun,
        status: "AKTIF",
      };

      const parsed = fixtureSchema.safeParse(aday);
      if (!parsed.success) {
        throw new Error(`${i + 2}. satır: ${formatZodError(parsed.error)}`);
      }
      const d = parsed.data;

      return {
        code: d.code,
        name: d.name,
        category: d.category,
        brandModel: d.brandModel ?? null,
        serialNo: d.serialNo ?? null,
        manufactureYear: d.manufactureYear ?? null,
        location: d.location ?? null,
        ownership: d.ownership ?? "Kendi",
        workingStatus: d.workingStatus ?? "Aktif",
        quantity: d.quantity,
        unit: d.unit ?? "adet",
        purchasePrice: moneyDec(d.purchasePrice),
        depreciationRate: d.depreciationRate ?? null,
        maintenancePeriod: d.maintenancePeriod ? bakimPeriyoduEtiketi(d.maintenancePeriod) : null,
        responsible: d.responsible ?? null,
        purchaseDate: new Date(d.purchaseDate),
        status: "AKTIF",
        isDemo: scope.isDemo,
      };
    });

    const existingFixtures = await prisma.fixture.findMany({
      where: { code: { in: fixturesToCreate.map(f => f.code) } },
      select: { code: true }
    });
    
    const existingCodes = new Set(existingFixtures.map(f => f.code));
    const newFixtures = fixturesToCreate.filter(f => !existingCodes.has(f.code));

    if (newFixtures.length === 0) {
      return { ok: false, error: "Tüm kayıtlar zaten mevcut veya hatalı." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.fixture.createMany({ data: newFixtures });
      for (const f of newFixtures) {
        if (f.category === "MAKINE") await makineParkinaEkle(tx, f, scope.isDemo);
      }
    }, { timeout: 60_000 });

    revalidatePath("/modul/demirbas");
    revalidatePath("/modul/makine-bakim");
    return { ok: true, count: newFixtures.length };
  } catch (err: any) {
    console.error("importFixturesFromExcel error:", err);
    return { ok: false, error: err.message || "İçe aktarma sırasında bir hata oluştu." };
  }
}
