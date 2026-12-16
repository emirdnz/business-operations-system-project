"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { EXPORT_TYPES, IMPORT_TYPES, type ExportType } from "@/lib/luca-schema";
import { creatorLabel } from "@/lib/creator";
import { STOK_ACILIS } from "@/lib/stok-liste";

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && "text" in v) return String(v.text);
  if (typeof v === "object" && "result" in v) return String(v.result ?? "");
  return String(v).trim();
}
function cellNum(v: ExcelJS.CellValue): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let t = cellText(v).trim();
  if (!t) return null;
  if (t.includes(",")) t = t.split(".").join("").replace(",", ".");
  else if (/^[1-9][0-9]{0,2}([.][0-9]{3})+$/.test(t)) t = t.split(".").join("");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export async function importExcel(formData: FormData) {
  const { session } = await requireRole([...FINANCE_ROLES]);
  const isDemo = isDemoUser(session);

  const type = String(formData.get("type") ?? "") as ExportType;
  if (!IMPORT_TYPES.includes(type)) {
    return { ok: false, error: "Bu tip içe aktarmayı desteklemiyor." };
  }

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { ok: false, error: "Dosya seçilmedi." };
  }

  let workbook: ExcelJS.Workbook;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    workbook = new ExcelJS.Workbook();
    const loadXlsx = workbook.xlsx.load.bind(workbook.xlsx) as unknown as (
      data: Uint8Array,
    ) => Promise<ExcelJS.Workbook>;
    await loadXlsx(buf);
  } catch {
    return { ok: false, error: "Dosya okunamadı. Geçerli bir .xlsx mi?" };
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) return { ok: false, error: "Çalışma sayfası bulunamadı." };

  const columns = EXPORT_TYPES[type].columns;
  const headerRow = sheet.getRow(1);
  const colIndexToKey = new Map<number, string>();
  headerRow.eachCell((cell, colNumber) => {
    const header = cellText(cell.value).toLocaleLowerCase("tr");
    const match = columns.find(
      (c) => c.header.toLocaleLowerCase("tr") === header,
    );
    if (match) colIndexToKey.set(colNumber, match.key);
  });

  if (colIndexToKey.size === 0) {
    return { ok: false, error: "Başlıklar tanınmadı. Şablonu kullanın." };
  }

  const inFile = new Set(colIndexToKey.values());
  const onlyPresent = <T extends Record<string, unknown>>(data: T): Partial<T> =>
    Object.fromEntries(Object.entries(data).filter(([k]) => inFile.has(k))) as Partial<T>;

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (let i = 2; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    const rec: Record<string, ExcelJS.CellValue> = {};
    colIndexToKey.forEach((key, colNumber) => {
      rec[key] = row.getCell(colNumber).value;
    });

    if (type === "customers") {
      const code = cellText(rec.code);
      const companyName = cellText(rec.companyName);
      if (!code || !companyName) {
        skipped++;
        continue;
      }
      const data = {
        companyName,
        sector: cellText(rec.sector) || null,
        contactName: cellText(rec.contactName) || null,
        phone: cellText(rec.phone) || null,
        email: cellText(rec.email) || null,
        taxNumber: cellText(rec.taxNumber) || null,
        status: cellText(rec.status) || "POTANSIYEL",
        segment: cellText(rec.segment) || null,
      };
      const exists = await prisma.customer.findFirst({ where: { code, isDemo } });
      if (exists) {
        const { status, ...rest } = onlyPresent(data);
        await prisma.customer.update({ where: { id: exists.id }, data: { ...rest, ...(cellText(rec.status) ? { status } : {}) } });
        updated++;
      } else {
        try {
          await prisma.customer.create({ data: { code, ...data, isDemo } });
          created++;
        } catch {
          skipped++;
        }
      }
    } else if (type === "suppliers") {
      const code = cellText(rec.code);
      const companyName = cellText(rec.companyName);
      if (!code || !companyName) {
        skipped++;
        continue;
      }
      const data = {
        companyName,
        contactName: cellText(rec.contactName) || null,
        phone: cellText(rec.phone) || null,
        email: cellText(rec.email) || null,
        taxOffice: cellText(rec.taxOffice) || null,
        taxNumber: cellText(rec.taxNumber) || null,
        muhasebeKodu: cellText(rec.muhasebeKodu).replace(/s/g, "") || null,
        address: cellText(rec.address) || null,
      };
      const exists = await prisma.supplier.findFirst({ where: { code, isDemo } });
      if (exists) {
        await prisma.supplier.update({ where: { id: exists.id }, data: onlyPresent(data) });
        updated++;
      } else {
        try {
          await prisma.supplier.create({ data: { code, ...data, isDemo } });
          created++;
        } catch {
          skipped++;
        }
      }
    } else if (type === "materials") {
      const code = cellText(rec.code);
      const name = cellText(rec.name);
      if (!code || !name) {
        skipped++;
        continue;
      }
      const data = {
        name,
        category: cellText(rec.category) || "HAMMADDE",
        unit: cellText(rec.unit) || "kg",
        currentStock: cellNum(rec.currentStock) ?? 0,
        criticalLevel: cellNum(rec.criticalLevel) ?? 0,
      };
      const exists = await prisma.material.findFirst({ where: { code, isDemo } });
      if (exists) {
        const newStock = cellNum(rec.currentStock);
        await prisma.$transaction(async (tx) => {
          const before = await tx.material.findUniqueOrThrow({ where: { id: exists.id }, select: { currentStock: true, unit: true } });
          await tx.material.update({
            where: { id: exists.id },
            data: {
              name,
              ...(cellText(rec.category) ? { category: data.category } : {}),
              ...(cellText(rec.unit) ? { unit: data.unit } : {}),
              ...(newStock !== null ? { currentStock: newStock } : {}),
              ...(cellNum(rec.criticalLevel) !== null ? { criticalLevel: data.criticalLevel } : {}),
            },
          });
          const diff = newStock === null ? 0 : Math.round((newStock - before.currentStock) * 1e6) / 1e6;
          if (diff !== 0) {
            await tx.stockMovement.create({
              data: {
                materialId: exists.id,
                type: diff > 0 ? "GIRIS" : "CIKIS",
                quantity: Math.abs(diff),
                unit: cellText(rec.unit) || before.unit,
                referenceType: "SAYIM",
                note: "Excel içe aktarma ile stok düzeltmesi",
                createdById: session.id,
                isDemo,
              },
            });
          }
        });
        updated++;
      } else {
        try {
          await prisma.material.create({
            data: {
              code,
              ...data,
              isDemo,
              createdByName: creatorLabel(session),
              ...(data.currentStock > 0
                ? { movements: { create: { type: "GIRIS", quantity: data.currentStock, unit: data.unit, ...STOK_ACILIS, createdById: session.id, isDemo } } }
                : {}),
            },
          });
          created++;
        } catch {
          skipped++;
        }
      }
    }
  }

  const message = `${created} yeni, ${updated} güncellendi, ${skipped} atlandı.`;
  await prisma.excelSyncLog.create({
    data: {
      direction: "IMPORT",
      module: EXPORT_TYPES[type].label,
      fileName: file.name,
      rowCount: created + updated,
      status: "BASARILI",
      message,
      syncedById: session.id,
      isDemo,
    },
  });

  revalidatePath("/modul/luca-kopru");
  revalidatePath("/modul/crm");
  revalidatePath("/modul/stok");
  revalidatePath("/");
  return { ok: true, message };
}
