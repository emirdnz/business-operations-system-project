"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { moneyDec } from "@/lib/money";
import { softDeleteData } from "@/lib/soft-delete";
import { requireRole, requireScope } from "@/lib/auth";
import { STOCK_ROLES, ADMIN_ROLES } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import {
  createMaterialSchema,
  createMovementSchema,
  createScrapSaleSchema,
  parseForm,
  idSchema,
} from "@/lib/validation";
import { nextMaterialCode } from "@/lib/material-code";
import { creatorLabel } from "@/lib/creator";
import { eslesmeSatirlari, STOK_ACILIS, type EslesmeSatiri } from "@/lib/stok-liste";

type CariParcaKodu = {
  partyId: string;
  partyType: "MUSTERI" | "TEDARIKCI";
  customerPartCode: string;
};

function cariParcaVerisi(cp: CariParcaKodu) {
  return cp.partyType === "TEDARIKCI"
    ? { supplierId: cp.partyId, customerId: null }
    : { customerId: cp.partyId, supplierId: null };
}

function parseCustomerParts(raw: FormDataEntryValue | null): CariParcaKodu[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  let arr: unknown;
  try {
    arr = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];

  const gorulen = new Set<string>();
  const cikti: CariParcaKodu[] = [];
  for (const x of arr) {
    const o = x as { partyId?: unknown; partyType?: unknown; customerPartCode?: unknown };
    const partyId = String(o?.partyId ?? "").trim();
    const kod = String(o?.customerPartCode ?? "").trim();
    const partyType = o?.partyType === "TEDARIKCI" ? "TEDARIKCI" : "MUSTERI";
    if (!partyId || !kod || gorulen.has(partyId)) continue;
    gorulen.add(partyId);
    cikti.push({ partyId, partyType, customerPartCode: kod.slice(0, 60) });
  }
  return cikti;
}

function optionalPositive(formData: FormData, key: string): number | undefined {
  const raw = String(formData.get(key) ?? "").trim().replace(",", ".");
  return raw ? Number(raw) : undefined;
}

export async function createMaterial(formData: FormData) {
  const { session, scope } = await requireRole([...STOCK_ROLES]);
  const isDemo = scope.isDemo;
  const customerParts = parseCustomerParts(formData.get("customerParts"));
  const parsed = parseForm(createMaterialSchema, {
    name: String(formData.get("name") ?? ""),
    code: undefined,
    category: String(formData.get("category") ?? "HAMMADDE"),
    unit: String(formData.get("unit") ?? "kg"),
    currentStock: Number(formData.get("currentStock") ?? 0),
    criticalLevel: Number(formData.get("criticalLevel") ?? 0),
    notes: String(formData.get("notes") ?? "") || undefined,
    rawMaterial: String(formData.get("rawMaterial") ?? "") || undefined,
    partyProductCode: String(formData.get("partyProductCode") ?? "") || undefined,
    barLengthMm: String(formData.get("barLengthMm") ?? "").trim()
      ? Number(formData.get("barLengthMm"))
      : undefined,
    netWeightGr: optionalPositive(formData, "netWeightGr"),
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const code = await nextMaterialCode(prisma, parsed.data.category);
    try {
      await prisma.$transaction(async (tx) => {
        const created = await tx.material.create({
          data: {
            code,
            name: parsed.data.name,
            category: parsed.data.category,
            unit: parsed.data.unit,
            currentStock: parsed.data.currentStock,
            criticalLevel: parsed.data.criticalLevel,
            notes: parsed.data.notes ?? null,
            rawMaterial: parsed.data.rawMaterial ?? null,
            partyProductCode: parsed.data.partyProductCode ?? null,
            barLengthMm: parsed.data.barLengthMm ?? null,
            netWeightGr: parsed.data.netWeightGr ?? null,
            createdByName: creatorLabel(session),
            isDemo,
          },
        });
        if (parsed.data.currentStock > 0) {
          await tx.stockMovement.create({
            data: {
              materialId: created.id,
              type: "GIRIS",
              quantity: parsed.data.currentStock,
              unit: parsed.data.unit,
              ...STOK_ACILIS,
              createdById: session.id,
              isDemo,
            },
          });
        }
        if (customerParts.length > 0) {
          await tx.customerPart.createMany({
            data: customerParts.map((cp) => ({
              materialId: created.id,
              customerPartCode: cp.customerPartCode,
              ...cariParcaVerisi(cp),
            })),
            skipDuplicates: true,
          });
        }
      });
      revalidatePath("/modul/stok");
      return { ok: true };
    } catch (err) {
      const isCodeConflict =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002" &&
        (err.meta?.target as string[] | undefined)?.includes("code");
      if (!isCodeConflict || attempt === MAX_ATTEMPTS) {
        if (isCodeConflict) return { ok: false, error: `"${code}" kodu zaten kullanımda.` };
        throw err;
      }
    }
  }
  return { ok: false, error: "Malzeme kaydedilemedi." };
}

export async function updateMaterial(id: string, formData: FormData) {
  const { scope } = await requireRole([...STOCK_ROLES]);
  const parsed = parseForm(createMaterialSchema, {
    name: String(formData.get("name") ?? ""),
    code: String(formData.get("code") ?? "") || undefined,
    category: String(formData.get("category") ?? "HAMMADDE"),
    unit: String(formData.get("unit") ?? "kg"),
    currentStock: Number(formData.get("currentStock") ?? 0),
    criticalLevel: Number(formData.get("criticalLevel") ?? 0),
    notes: String(formData.get("notes") ?? "") || undefined,
    rawMaterial: String(formData.get("rawMaterial") ?? "") || undefined,
    partyProductCode: String(formData.get("partyProductCode") ?? "") || undefined,
    barLengthMm: String(formData.get("barLengthMm") ?? "").trim()
      ? Number(formData.get("barLengthMm"))
      : undefined,
    netWeightGr: optionalPositive(formData, "netWeightGr"),
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const sent = (k: string) => formData.has(k);
  await prisma.material.update({
    where: { id },
    data: {
      name: parsed.data.name,
      code: parsed.data.code,
      category: parsed.data.category,
      unit: parsed.data.unit,
      criticalLevel: parsed.data.criticalLevel,
      ...(sent("notes") ? { notes: parsed.data.notes ?? null } : {}),
      ...(sent("rawMaterial") ? { rawMaterial: parsed.data.rawMaterial ?? null } : {}),
      ...(sent("partyProductCode") ? { partyProductCode: parsed.data.partyProductCode ?? null } : {}),
      ...(sent("barLengthMm") ? { barLengthMm: parsed.data.barLengthMm ?? null } : {}),
      ...(sent("netWeightGr") ? { netWeightGr: parsed.data.netWeightGr ?? null } : {}),
    },
  });

  revalidatePath("/modul/stok");
  revalidatePath(`/modul/stok/${id}`);
  return { ok: true };
}

export async function createMovement(formData: FormData) {
  const { session, scope } = await requireRole([...STOCK_ROLES]);
  const isDemo = scope.isDemo;
  const parsed = parseForm(createMovementSchema, {
    materialId: String(formData.get("materialId") ?? ""),
    type: String(formData.get("type") ?? "GIRIS"),
    quantity: Number(formData.get("quantity") ?? 0),
    lotNo: String(formData.get("lotNo") ?? "") || undefined,
    unitPrice: formData.get("unitPrice") ? Number(formData.get("unitPrice")) : undefined,
    note: String(formData.get("note") ?? "") || undefined,
    supplierId: String(formData.get("supplierId") ?? "") || undefined,
    orderId: String(formData.get("orderId") ?? "") || undefined,
    customerId: String(formData.get("customerId") ?? "") || undefined,
    referenceType: String(formData.get("referenceType") ?? "") || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  let customerId = parsed.data.customerId;
  const { supplierId, orderId, referenceType } = parsed.data;

  const material = await prisma.material.findUnique({ where: { id: parsed.data.materialId } });
  if (!material) return { ok: false, error: "Malzeme bulunamadı." };

  if (orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (order && order.customerId) {
      customerId = order.customerId;
    }
  }

  const delta = parsed.data.type === "GIRIS" ? parsed.data.quantity : -parsed.data.quantity;
  const newStock = material.currentStock + delta;
  if (newStock < 0) {
    return { ok: false, error: `Yetersiz stok. Mevcut: ${material.currentStock} ${material.unit}.` };
  }

  try {
    await prisma.$transaction(async (tx) => {
      let lotId = null;
      if (parsed.data.lotNo) {
        if (parsed.data.type === "GIRIS") {
          const mevcutLot = await tx.stockLot.findUnique({
            where: { materialId_lotNo: { materialId: parsed.data.materialId, lotNo: parsed.data.lotNo } },
          });

          let yeniFiyat = parsed.data.unitPrice != null ? moneyDec(parsed.data.unitPrice) : null;
          if (mevcutLot) {
            const eskiFiyat = mevcutLot.unitPrice != null ? Number(mevcutLot.unitPrice) : null;
            const gelenFiyat = parsed.data.unitPrice ?? null;
            if (eskiFiyat != null && gelenFiyat != null) {
              const toplamMiktar = mevcutLot.quantity + parsed.data.quantity;
              yeniFiyat = toplamMiktar > 0
                ? moneyDec((mevcutLot.quantity * eskiFiyat + parsed.data.quantity * gelenFiyat) / toplamMiktar)
                : moneyDec(gelenFiyat);
            } else if (gelenFiyat == null) {
              yeniFiyat = mevcutLot.unitPrice ?? null;
            }
          }

          const lot = await tx.stockLot.upsert({
            where: { materialId_lotNo: { materialId: parsed.data.materialId, lotNo: parsed.data.lotNo } },
            create: {
              materialId: parsed.data.materialId,
              lotNo: parsed.data.lotNo,
              quantity: parsed.data.quantity,
              unitPrice: yeniFiyat,
              supplierId: supplierId ?? null,
              isDemo,
            },
            update: {
              quantity: { increment: parsed.data.quantity },
              unitPrice: yeniFiyat,
            },
          });
          lotId = lot.id;
        } else {
          const lot = await tx.stockLot.findUnique({
            where: { materialId_lotNo: { materialId: parsed.data.materialId, lotNo: parsed.data.lotNo } },
          });
          if (!lot || lot.quantity < parsed.data.quantity) {
            throw new Error(`Lot ${parsed.data.lotNo} için yetersiz lot stoğu.`);
          }
          const updated = await tx.stockLot.update({
            where: { id: lot.id },
            data: { quantity: { decrement: parsed.data.quantity } },
          });
          lotId = updated.id;
        }
      }

      await tx.stockMovement.create({
        data: {
          materialId: parsed.data.materialId,
          type: parsed.data.type,
          quantity: parsed.data.quantity,
          unit: material.unit,
          lotNo: parsed.data.lotNo ?? null,
          lotId,
          unitPrice: parsed.data.unitPrice != null ? moneyDec(parsed.data.unitPrice) : null,
          note: parsed.data.note ?? null,
          supplierId: supplierId ?? null,
          orderId: orderId ?? null,
          customerId: customerId ?? null,
          referenceType: referenceType ?? null,
          createdById: session?.id ?? null,
          isDemo,
        },
      });

      const guncellenen = await tx.material.updateMany({
        where: {
          id: parsed.data.materialId,
          ...(delta < 0 ? { currentStock: { gte: parsed.data.quantity } } : {}),
        },
        data: { currentStock: { increment: delta } },
      });
      if (guncellenen.count === 0) {
        throw new Error(
          `Yetersiz stok. Bu sırada başka bir hareket işlenmiş olabilir, listeyi yenileyip tekrar deneyin.`,
        );
      }
    });
  } catch (err: any) {
    return { ok: false, error: err.message || "İşlem sırasında bir hata oluştu." };
  }

  revalidatePath("/modul/stok");
  return { ok: true };
}

export async function createScrapSale(formData: FormData) {
  const { session, scope } = await requireRole([...STOCK_ROLES]);
  const isDemo = scope.isDemo;
  const parsed = parseForm(createScrapSaleSchema, {
    weightKg: Number(formData.get("weightKg") ?? 0),
    unitPrice: Number(formData.get("unitPrice") ?? 0),
    buyer: String(formData.get("buyer") ?? "") || undefined,
    customerId: String(formData.get("customerId") ?? "") || undefined,
    isOfficial: formData.get("isOfficial") === "on",
    note: String(formData.get("note") ?? "") || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const total = parsed.data.weightKg * parsed.data.unitPrice;

  await prisma.$transaction(async (tx) => {
    const scrap = await tx.scrapSale.create({
      data: {
        weightKg: parsed.data.weightKg,
        unitPrice: moneyDec(parsed.data.unitPrice),
        totalAmount: moneyDec(total),
        buyer: parsed.data.buyer ?? null,
        customerId: parsed.data.customerId ?? null,
        isOfficial: parsed.data.isOfficial,
        note: parsed.data.note ?? null,
        isDemo,
        createdById: session?.id,
      },
    });

    await tx.financialMovement.create({
      data: {
        direction: "GELIR",
        method: "NAKIT",
        category: "Hurda Satışı",
        amount: moneyDec(total),
        description: `Talaş/Hurda Satışı (${parsed.data.weightKg} kg)${parsed.data.buyer ? ` - Alıcı: ${parsed.data.buyer}` : ''}`,
        date: new Date(),
        settled: true,
        settledDate: new Date(),
        createdById: session?.id,
      }
    });
  });

  revalidatePath("/modul/stok");
  revalidatePath("/modul/finans");
  return { ok: true };
}

export async function softDeleteMaterial(id: string) {
  await requireRole([...ADMIN_ROLES]);
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };
  await prisma.material.update({ where: { id }, data: softDeleteData() });
  revalidatePath("/modul/stok");
  return { ok: true };
}

export async function createUrgentPurchaseRequest(materialId: string) {
  await requireRole([...STOCK_ROLES]);
  const material = await prisma.material.findUnique({ where: { id: materialId } });
  if (!material) return { ok: false, error: "Malzeme bulunamadı." };

  const qty = material.criticalLevel > 0 ? material.criticalLevel * 2 : 100;

  await prisma.purchaseRequest.create({
    data: {
      materialId: material.id,
      qty,
      department: "Üretim",
      cost: 0,
      priority: "Acil",
      status: "Onay Bekliyor",
    },
  });

  revalidatePath("/modul/stok");
  revalidatePath("/modul/satin-alma");
  return { ok: true };
}

export async function addCustomerPart(formData: FormData) {
  const { scope } = await requireRole([...STOCK_ROLES]);
  const materialId = String(formData.get("materialId") ?? "");
  const partyId = String(formData.get("partyId") ?? "");
  const partyType = formData.get("partyType") === "TEDARIKCI" ? "TEDARIKCI" : "MUSTERI";
  const customerPartCode = String(formData.get("customerPartCode") ?? "").trim();

  if (!materialId || !partyId || !customerPartCode) {
    return { ok: false, error: "Tüm alanlar zorunludur." };
  }

  try {
    const where =
      partyType === "TEDARIKCI"
        ? { supplierId_materialId: { supplierId: partyId, materialId } }
        : { customerId_materialId: { customerId: partyId, materialId } };

    await prisma.customerPart.upsert({
      where,
      create: {
        materialId,
        customerPartCode,
        ...cariParcaVerisi({ partyId, partyType, customerPartCode }),
      },
      update: {
        customerPartCode,
        deletedAt: null,
        deletedBy: null,
      },
    });

    revalidatePath("/modul/stok");
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: "Müşteri ürün kodu eklenirken hata oluştu." };
  }
}

export async function deleteCustomerPart(id: string) {
  const { scope } = await requireRole([...STOCK_ROLES]);
  try {
    await prisma.customerPart.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/modul/stok");
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: "Eşleştirme silinirken hata oluştu." };
  }
}

export async function getMaterialMatches(
  materialId: string,
): Promise<{ ok: true; rows: EslesmeSatiri[] } | { ok: false; error: string }> {
  const { scope } = await requireScope();
  if (typeof materialId !== "string" || !materialId || materialId.length > 64) {
    return { ok: false, error: "Geçersiz kayıt." };
  }
  try {
    const kayitlar = await prisma.customerPart.findMany({
      where: { materialId, material: { isDemo: scope.isDemo } },
      select: {
        id: true,
        materialId: true,
        customerId: true,
        supplierId: true,
        customerPartCode: true,
        customer: { select: { companyName: true, status: true } },
        supplier: { select: { companyName: true, status: true } },
      },
    });
    return { ok: true, rows: eslesmeSatirlari(kayitlar) };
  } catch {
    return { ok: false, error: "Eşleşen cariler yüklenemedi." };
  }
}
