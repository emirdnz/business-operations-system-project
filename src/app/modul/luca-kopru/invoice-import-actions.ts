"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { moneyDec } from "@/lib/money";
import {
  cellDate,
  cellNum,
  cellText,
  mapInvoiceHeaders,
  parseInvoiceType,
  type OrphanInvoiceRow,
} from "@/lib/invoice-excel-import";
import { nextPrefixedCode, codeNumber } from "@/lib/next-code";

const FIN_ROLES = FINANCE_ROLES;

function toIso(d: Date): string {
  return d.toISOString();
}

async function nextPartyCode(prefix: string, isDemo: boolean): Promise<string> {
  const [c, s] = await Promise.all([
    nextPrefixedCode(prisma.customer, prefix, { where: { isDemo }, pad: 4 }),
    nextPrefixedCode(prisma.supplier, prefix, { where: { isDemo }, pad: 4 }),
  ]);
  return codeNumber(c) >= codeNumber(s) ? c : s;
}

async function persistImportedInvoice(opts: {
  row: OrphanInvoiceRow;
  isDemo: boolean;
  customerId?: string | null;
  supplierId?: string | null;
}) {
  const { row, isDemo, customerId, supplierId } = opts;
  const issueDate = new Date(row.issueDate);
  const dueDate = new Date(row.dueDate);
  const invoiceNo = row.gibInvoiceNo;

  const inv = await prisma.invoice.create({
    data: {
      invoiceNo,
      type: row.invoiceType,
      customerId: customerId ?? null,
      supplierId: supplierId ?? null,
      issueDate,
      dueDate,
      subtotal: moneyDec(row.netTotal),
      taxRate: moneyDec(row.kdvRate),
      taxAmount: moneyDec(row.kdvAmount),
      totalAmount: moneyDec(row.totalAmount),
      currency: row.currency || "TRY",
      status: "KESILDI",
      isDemo,
      isImported: true,
      kdvRate: row.kdvRate,
      kdvAmount: moneyDec(row.kdvAmount),
      tevkifatRate: row.tevkifatRate,
      tevkifatAmount: moneyDec(row.tevkifatAmount),
      netTotal: moneyDec(row.netTotal),
      gibInvoiceNo: row.gibInvoiceNo,
      notes: `İçeri aktarım — GİB: ${row.gibInvoiceNo}`,
      items: {
        create: [
          {
            description: `İçe aktarılan fatura ${row.gibInvoiceNo}`,
            quantity: 1,
            unit: "adet",
            unitPrice: moneyDec(row.netTotal),
            amount: moneyDec(row.netTotal),
          },
        ],
      },
    },
  });

  return inv;
}

export async function importInvoicesFromExcel(formData: FormData): Promise<{
  ok: boolean;
  error?: string;
  message?: string;
  successCount?: number;
  skippedDup?: number;
  errorCount?: number;
  orphans?: OrphanInvoiceRow[];
}> {
  const { session, scope } = await requireRole([...FIN_ROLES]);
  const isDemo = scope.isDemo;

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { ok: false, error: "Dosya seçilmedi." };
  }

  const source = String(formData.get("source") ?? "ISNET_EXCEL").trim() || "ISNET_EXCEL";

  let workbook: ExcelJS.Workbook;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    workbook = new ExcelJS.Workbook();
    const loadXlsx = workbook.xlsx.load.bind(workbook.xlsx) as unknown as (
      data: Uint8Array,
    ) => Promise<ExcelJS.Workbook>;
    await loadXlsx(buf);
  } catch {
    return { ok: false, error: "Excel okunamadı. Geçerli bir .xlsx yükleyin." };
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) return { ok: false, error: "Çalışma sayfası bulunamadı." };

  const colMap = mapInvoiceHeaders(sheet.getRow(1));
  if (![...colMap.values()].includes("gibInvoiceNo") || ![...colMap.values()].includes("taxNumber")) {
    return {
      ok: false,
      error: "Başlıklar tanınmadı. En azından GİB Fatura No ve VKN/TCKN sütunları gerekli.",
    };
  }

  let successCount = 0;
  let skippedDup = 0;
  let errorCount = 0;
  const errorDetails: string[] = [];
  const orphans: OrphanInvoiceRow[] = [];

  for (let i = 2; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    const rec: Record<string, ExcelJS.CellValue> = {};
    colMap.forEach((key, colNumber) => {
      rec[key] = row.getCell(colNumber).value;
    });

    const gibInvoiceNo = cellText(rec.gibInvoiceNo).replace(/\s/g, "");
    const taxNumber = cellText(rec.taxNumber).replace(/\s/g, "");
    if (!gibInvoiceNo && !taxNumber) continue;

    if (!gibInvoiceNo) {
      errorCount++;
      errorDetails.push(`Satır ${i}: GİB fatura no eksik.`);
      continue;
    }

    try {
      const existing = await prisma.invoice.findFirst({
        where: {
          OR: [{ gibInvoiceNo }, { invoiceNo: gibInvoiceNo }],
          deletedAt: null,
        },
        select: { id: true },
      });
      if (existing) {
        skippedDup++;
        continue;
      }

      const issueDate = cellDate(rec.issueDate) ?? new Date();
      const dueDate = cellDate(rec.dueDate) ?? issueDate;
      const netTotal = cellNum(rec.netTotal);
      const kdvAmount = cellNum(rec.kdvAmount);
      let kdvRate = cellNum(rec.kdvRate);
      if (!kdvRate && netTotal > 0 && kdvAmount > 0) {
        kdvRate = Math.round((kdvAmount / netTotal) * 1000) / 10;
      }
      if (!kdvRate) kdvRate = 20;
      let totalAmount = cellNum(rec.totalAmount);
      if (!totalAmount) totalAmount = netTotal + kdvAmount;

      const invoiceType = parseInvoiceType(cellText(rec.invoiceType));
      const companyNameHint = cellText(rec.companyName) || null;
      const tevkifatRate = cellText(rec.tevkifatRate) || null;
      const tevkifatAmount = cellNum(rec.tevkifatAmount);
      if (tevkifatAmount > 0 && Math.abs(totalAmount - (netTotal + kdvAmount)) < 0.01) {
        totalAmount = Math.round((totalAmount - tevkifatAmount) * 100) / 100;
      }
      const currency = cellText(rec.currency) || "TRY";

      const payload: OrphanInvoiceRow = {
        gibInvoiceNo,
        issueDate: toIso(issueDate),
        dueDate: toIso(dueDate),
        taxNumber,
        accountCode: cellText(rec.accountCode).replace(/\s/g, "") || null,
        companyNameHint,
        invoiceType,
        netTotal,
        kdvAmount,
        kdvRate,
        totalAmount,
        tevkifatRate,
        tevkifatAmount,
        currency,
      };

      const accountCode = payload.accountCode;

      const tipMetni = cellText(rec.invoiceType).toLocaleUpperCase("tr").replace(/İ/g, "I");
      const tedarikciOnce =
        invoiceType === "ALIS" ||
        invoiceType === "FASON_TEVKIFAT" ||
        (invoiceType === "IADE" && /ALI[SŞ]/.test(tipMetni));
      const cariBul = async (
        musteri: () => Promise<{ id: string } | null>,
        tedarikci: () => Promise<{ id: string } | null>,
      ) => {
        if (tedarikciOnce) {
          const s = await tedarikci();
          return s ? { customer: null, supplier: s } : { customer: await musteri(), supplier: null };
        }
        const c = await musteri();
        return c ? { customer: c, supplier: null } : { customer: null, supplier: await tedarikci() };
      };

      let customer: { id: string } | null = null;
      let supplier: { id: string } | null = null;

      if (taxNumber) {
        ({ customer, supplier } = await cariBul(
          () => prisma.customer.findFirst({ where: { taxNumber, isDemo, deletedAt: null }, select: { id: true } }),
          () => prisma.supplier.findFirst({ where: { taxNumber, isDemo, deletedAt: null }, select: { id: true } }),
        ));
      }

      if (!customer && !supplier && accountCode) {
        ({ customer, supplier } = await cariBul(
          () =>
            prisma.customer.findFirst({
              where: { isDemo, deletedAt: null, OR: [{ accountCode }, { muhasebeKodu: accountCode }] },
              select: { id: true },
            }),
          () =>
            prisma.supplier.findFirst({
              where: { isDemo, deletedAt: null, OR: [{ accountCode }, { muhasebeKodu: accountCode }] },
              select: { id: true },
            }),
        ));
      }

      if (!customer && !supplier) {
        orphans.push(payload);
        continue;
      }

      let customerId = customer?.id ?? null;
      let supplierId = supplier?.id ?? null;
      if (invoiceType === "ALIS" || invoiceType === "FASON_TEVKIFAT") {
        if (supplierId) customerId = null;
      } else if (customerId) {
        supplierId = null;
      }

      await persistImportedInvoice({
        row: payload,
        isDemo,
        customerId,
        supplierId,
      });
      successCount++;
    } catch (e) {
      errorCount++;
      errorDetails.push(`Satır ${i} (${gibInvoiceNo}): ${e instanceof Error ? e.message : "hata"}`);
    }
  }

  await prisma.invoiceImportLog.create({
    data: {
      importedBy: session.fullName || session.email,
      source,
      successCount,
      errorCount: errorCount + orphans.length,
      details: [
        `Dosya: ${file.name}`,
        `Mükerrer atlanan: ${skippedDup}`,
        `Orphan (eşleşmeyen): ${orphans.length}`,
        ...errorDetails.slice(0, 30),
      ].join("\n"),
    },
  });

  revalidatePath("/modul/luca-kopru");
  revalidatePath("/modul/fatura");
  revalidatePath("/modul/finans");

  return {
    ok: true,
    message: `${successCount} fatura aktarıldı, ${skippedDup} mükerrer atlandı, ${orphans.length} eşleşmeyen, ${errorCount} hata.`,
    successCount,
    skippedDup,
    errorCount,
    orphans,
  };
}

export async function resolveOrphanWithExistingParty(payload: {
  orphan: OrphanInvoiceRow;
  partyType: "CUSTOMER" | "SUPPLIER";
  partyId: string;
}) {
  const { scope } = await requireRole([...FIN_ROLES]);
  const { orphan, partyType, partyId } = payload;

  const dup = await prisma.invoice.findFirst({
    where: {
      OR: [{ gibInvoiceNo: orphan.gibInvoiceNo }, { invoiceNo: orphan.gibInvoiceNo }],
      deletedAt: null,
    },
  });
  if (dup) return { ok: false, error: "Bu GİB no zaten kayıtlı." };

  await persistImportedInvoice({
    row: orphan,
    isDemo: scope.isDemo,
    customerId: partyType === "CUSTOMER" ? partyId : null,
    supplierId: partyType === "SUPPLIER" ? partyId : null,
  });

  revalidatePath("/modul/luca-kopru");
  revalidatePath("/modul/fatura");
  revalidatePath("/modul/finans");
  return { ok: true };
}

export async function resolveOrphanWithNewParty(payload: {
  orphan: OrphanInvoiceRow;
  partyType: "CUSTOMER" | "SUPPLIER";
  companyName: string;
}) {
  const { scope } = await requireRole([...FIN_ROLES]);
  const { orphan, partyType } = payload;
  const companyName = payload.companyName.trim() || orphan.companyNameHint || "Bilinmeyen Cari";

  const dup = await prisma.invoice.findFirst({
    where: {
      OR: [{ gibInvoiceNo: orphan.gibInvoiceNo }, { invoiceNo: orphan.gibInvoiceNo }],
      deletedAt: null,
    },
  });
  if (dup) return { ok: false, error: "Bu GİB no zaten kayıtlı." };

  let customerId: string | null = null;
  let supplierId: string | null = null;

  if (partyType === "CUSTOMER") {
    const code = await nextPartyCode("MUS-IMP-", scope.isDemo);
    const c = await prisma.customer.create({
      data: {
        code,
        companyName,
        taxNumber: orphan.taxNumber || null,
        status: "AKTIF",
        isDemo: scope.isDemo,
        notes: "Fatura içeri aktarımından otomatik oluşturuldu.",
      },
    });
    customerId = c.id;
  } else {
    const code = await nextPartyCode("TED-IMP-", scope.isDemo);
    const s = await prisma.supplier.create({
      data: {
        code,
        companyName,
        taxNumber: orphan.taxNumber || null,
        status: "AKTIF",
        isDemo: scope.isDemo,
        notes: "Fatura içeri aktarımından otomatik oluşturuldu.",
      },
    });
    supplierId = s.id;
  }

  await persistImportedInvoice({
    row: orphan,
    isDemo: scope.isDemo,
    customerId,
    supplierId,
  });

  revalidatePath("/modul/luca-kopru");
  revalidatePath("/modul/fatura");
  revalidatePath("/modul/crm");
  revalidatePath("/modul/finans");
  return { ok: true };
}
