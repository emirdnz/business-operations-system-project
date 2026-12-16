"use server";

import { revalidatePath } from "next/cache";
import { parseNoteTagsJson } from "@/lib/note-tags";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { moneyDec, rateDec } from "@/lib/money";
import { nextOrderNo, nextQuoteNo } from "@/lib/sequences";
import { ensureOrderItemStockCards, type AutoCreatedStockCard } from "@/lib/product-stock";
import { createQuoteSchema, parseForm, updateQuoteStatusSchema } from "@/lib/validation";
import { parseDealContactsJson, toDealContactCreateData } from "@/lib/deal-contacts";
import type { QuotePartyType } from "@/lib/quote-party";
import { lineNoAt } from "@/lib/account-code";
import { getCostCalculationSettings } from "@/lib/cost-settings";
import {
  buildTrustedQuoteTotals,
  toPrismaQuoteItemCreate,
  type TrustedQuoteItemInput,
} from "@/lib/quote-server-totals";

async function findOrderForQuote(
  quoteNo: string,
  partyType: string,
  customerId: string | null,
  supplierId: string | null,
) {
  return prisma.order.findFirst({
    where: {
      ...(partyType === "TEDARIKCI"
        ? { supplierId: supplierId ?? undefined, partyType: "TEDARIKCI" }
        : { customerId: customerId ?? undefined, partyType: "MUSTERI" }),
      OR: [
        { quoteNo },
        { notes: { contains: quoteNo } }
      ],
      deletedAt: null,
    },
    select: { id: true, orderNo: true },
  });
}

async function resolveQuoteParty(
  partyType: QuotePartyType,
  customerId: string | undefined,
  supplierId: string | undefined,
  isDemo: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (partyType === "MUSTERI") {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, isDemo, deletedAt: null },
    });
    if (!customer) return { ok: false, error: "Seçilen müşteri bulunamadı." };
    return { ok: true };
  }
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, isDemo, deletedAt: null },
  });
  if (!supplier) return { ok: false, error: "Seçilen tedarikçi bulunamadı." };
  return { ok: true };
}

function noteTagsData(formData: FormData): { noteTags?: string[] } {
  const tags = parseNoteTagsJson(formData.get("noteTagsJson"));
  return tags === undefined ? {} : { noteTags: tags };
}

function parseQuoteForm(formData: FormData, items: unknown[]) {
  const exchangeRaw = String(formData.get("exchangeRate") ?? "").trim();
  return parseForm(createQuoteSchema, {
    partyType: String(formData.get("partyType") ?? "MUSTERI"),
    customerId: String(formData.get("customerId") ?? "").trim() || undefined,
    supplierId: String(formData.get("supplierId") ?? "").trim() || undefined,
    currency: String(formData.get("currency") ?? "TRY"),
    exchangeRate: exchangeRaw ? Number(exchangeRaw) : undefined,
    taxRate: Number(formData.get("taxRate") ?? "20"),
    paymentTermDays: Number(formData.get("paymentTermDays") ?? "0"),
    validUntil: String(formData.get("validUntil") ?? "").trim() || undefined,
    leadTimeDays: Number(formData.get("leadTimeDays") ?? "0"),
    source: String(formData.get("source") ?? "MANUEL"),
    sourceProofText: String(formData.get("sourceProofText") ?? "").trim() || undefined,
    officialDocumentExpected: formData.get("officialDocumentExpected") === "on",
    priority: String(formData.get("priority") ?? "NORMAL"),
    dealContacts: parseDealContactsJson(formData.get("dealContacts")),
    notes: String(formData.get("notes") ?? "").trim() || undefined,
    freightCostTry: Number(formData.get("freightCostTry") ?? 0),
    insuranceCostTry: Number(formData.get("insuranceCostTry") ?? 0),
    customsCostTry: Number(formData.get("customsCostTry") ?? 0),
    items,
  });
}

async function resolveTrustedQuoteTotals(args: {
  items: TrustedQuoteItemInput[];
  taxRate: number;
  paymentTermDays: number;
  currency: string;
  exchangeRate?: number | null;
  expenses?: { freightCostTry: number; insuranceCostTry: number; customsCostTry: number };
}) {
  const costParams = await getCostCalculationSettings();
  const allowedTaxRates = costParams.taxRateOptions.map((o) => o.rate);
  return buildTrustedQuoteTotals({
    ...args,
    costParams,
    allowedTaxRates,
  });
}

export async function createQuote(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(editRolesForModule("teklif"));
  const scope = demoFilter(session);

  let rawItems: unknown[] = [];
  try {
    rawItems = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, error: "Kalemler okunamadı." };
  }

  const parsed = parseQuoteForm(formData, rawItems);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const {
    partyType,
    customerId,
    supplierId,
    currency,
    exchangeRate,
    taxRate,
    paymentTermDays,
    validUntil,
    leadTimeDays,
    source,
    sourceProofText,
    officialDocumentExpected,
    priority,
    notes,
    freightCostTry,
    insuranceCostTry,
    customsCostTry,
    items: trustedItems,
    dealContacts,
  } = parsed.data;

  const partyCheck = await resolveQuoteParty(partyType, customerId, supplierId, scope.isDemo);
  if (!partyCheck.ok) return { ok: false, error: partyCheck.error };

  const totals = await resolveTrustedQuoteTotals({
    items: trustedItems,
    taxRate,
    paymentTermDays,
    currency,
    exchangeRate,
    expenses: { freightCostTry, insuranceCostTry, customsCostTry },
  });
  if (!totals.ok) return { ok: false, error: totals.error };

  const { items: serverItems, totalAmountInclTax, taxRate: safeTaxRate, expensesTry } = totals.data;
  const itemData = serverItems.map(toPrismaQuoteItemCreate);

  const creatorName = session ? `${session.fullName} (${session.role})` : "Sistem Yöneticisi (ADMIN)";
  const initialHistory = [{
    userName: session ? session.fullName : "Sistem Yöneticisi",
    userRole: session ? session.role : "ADMIN",
    action: "Oluşturdu",
    date: new Date().toISOString(),
  }];

  const quote = await prisma.quote.create({
    data: {
      quoteNo: await nextQuoteNo(),
      version: 1,
      partyType,
      customerId: partyType === "MUSTERI" ? customerId : null,
      supplierId: partyType === "TEDARIKCI" ? supplierId : null,
      status: "TASLAK",
      totalAmount: moneyDec(totalAmountInclTax),
      taxRate: safeTaxRate,
      paymentTermDays,
      currency,
      exchangeRate: currency !== "TRY" && exchangeRate ? rateDec(exchangeRate) : null,
      validUntil: validUntil ? new Date(validUntil) : null,
      leadTimeDays: leadTimeDays || 0,
      dealContacts: { create: toDealContactCreateData(dealContacts) },
      source,
      sourceProofText: sourceProofText ?? null,
      officialDocumentExpected,
      priority,
      notes: notes ?? null,
      ...noteTagsData(formData),
      freightCostTry: moneyDec(expensesTry.freightCostTry),
      insuranceCostTry: moneyDec(expensesTry.insuranceCostTry),
      customsCostTry: moneyDec(expensesTry.customsCostTry),
      isDemo: scope.isDemo,
      createdByName: creatorName,
      historyJson: initialHistory,
      items: { create: itemData },
    },
  });

  await prisma.customerActivity.create({
    data: {
      customerId: partyType === "MUSTERI" ? customerId : null,
      supplierId: partyType === "TEDARIKCI" ? supplierId : null,
      type: "TEKLIF",
      title: `Teklif oluşturuldu: ${quote.quoteNo}`,
      detail: `${serverItems.length} kalem, ${currency}`,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });

  revalidatePath("/modul/teklif");
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function updateQuoteStatus(
  id: string,
  rawStatus: string,
  rawLostReason?: string,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = updateQuoteStatusSchema.safeParse({ id, status: rawStatus, lostReason: rawLostReason });
  if (!parsed.success) return { ok: false, error: "Geçersiz durum verisi." };
  const { status, lostReason } = parsed.data;
  const { session } = await requireRole(editRolesForModule("teklif"));
  const scope = demoFilter(session);

  const quote = await prisma.quote.findFirst({ where: { id, isDemo: scope.isDemo } });
  if (!quote) return { ok: false, error: "Teklif bulunamadı." };

  if (quote.orderNo && status !== "KABUL") {
    return {
      ok: false,
      error: `Bu teklif ${quote.orderNo} numaralı siparişe dönüşmüş. Durumu değiştirmek için önce siparişi iptal edin.`,
    };
  }

  let history: any[] = [];
  try {
    history = (Array.isArray(quote.historyJson) ? quote.historyJson : []) as any[];
  } catch {}
  if (history.length === 0) {
    history.push({
      userName: quote.createdByName ? quote.createdByName.split(" (")[0] : "Sistem Yöneticisi",
      userRole: quote.createdByName && quote.createdByName.includes("(") ? quote.createdByName.split("(")[1].replace(")", "") : "ADMIN",
      action: "Oluşturdu",
      date: quote.createdAt.toISOString(),
    });
  }
  let statusLabel: string = status;
  if (status === "TASLAK") statusLabel = "Taslak";
  else if (status === "GONDERILDI") statusLabel = "Gönderildi";
  else if (status === "REVIZE") statusLabel = "Revize / Pazarlık";
  else if (status === "KABUL") statusLabel = "Onaylandı";
  else if (status === "RED") statusLabel = "Kaybedildi";

  let actionText = `Durum güncellendi: ${statusLabel}`;
  if (lostReason) {
    actionText += ` (Neden: ${lostReason})`;
  }

  history.push({
    userName: session ? session.fullName : "Sistem Yöneticisi",
    userRole: session ? session.role : "ADMIN",
    action: actionText,
    date: new Date().toISOString(),
  });

  await prisma.quote.update({
    where: { id },
    data: { 
      status, 
      lostReason: status === "RED" ? lostReason ?? null : null,
      historyJson: history,
    },
  });

  revalidatePath("/modul/teklif");
  revalidatePath("/modul/siparis");
  return { ok: true };
}

export async function convertToOrder(quoteId: string): Promise<{
  ok: boolean;
  error?: string;
  orderNo?: string;
  autoStockCards?: AutoCreatedStockCard[];
}> {
  const { session } = await requireRole(editRolesForModule("teklif"));
  const scope = demoFilter(session);

  const quote = await prisma.quote.findFirst({
    where: { id: quoteId, isDemo: scope.isDemo },
    include: { items: true, dealContacts: true },
  });
  if (!quote) return { ok: false, error: "Teklif bulunamadı." };

  const existing = await findOrderForQuote(
    quote.quoteNo,
    quote.partyType,
    quote.customerId,
    quote.supplierId,
  );
  if (existing) {
    await prisma.quote.update({
      where: { id: quoteId },
      data: { status: "KABUL", orderNo: existing.orderNo },
    });
    return { ok: true, orderNo: existing.orderNo };
  }

  const orderNo = await nextOrderNo();
  const note = `${quote.quoteNo} numaralı teklif onaylandığı için ${orderNo} numaralı sipariş formu oluşturulmuştur.`;

  const quoteFx =
    quote.currency !== "TRY" && quote.exchangeRate && Number(quote.exchangeRate) > 0
      ? Number(quote.exchangeRate)
      : 1;
  const quoteItemsSubtotal = quote.items.reduce(
    (s, it) => s + it.quantity * Number(it.unitPrice),
    0,
  );
  const quoteExpensesInCurrency =
    (Number(quote.freightCostTry) +
      Number(quote.insuranceCostTry) +
      Number(quote.customsCostTry)) /
    quoteFx;
  const orderTotalExclTax = quoteItemsSubtotal + quoteExpensesInCurrency;

  let autoStockCards: AutoCreatedStockCard[] = [];

  await prisma.$transaction(async (tx) => {
    const createdOrder = await tx.order.create({
      data: {
        orderNo,
        partyType: quote.partyType,
        customerId: quote.partyType === "MUSTERI" ? quote.customerId : null,
        supplierId: quote.partyType === "TEDARIKCI" ? quote.supplierId : null,
        status: "ALINDI",
        source: quote.source,
        priority: quote.priority,
        totalAmount: moneyDec(orderTotalExclTax),
        currency: quote.currency,
        freightCostTry: quote.freightCostTry,
        insuranceCostTry: quote.insuranceCostTry,
        customsCostTry: quote.customsCostTry,
        dueDate: quote.leadTimeDays ? new Date(Date.now() + quote.leadTimeDays * 24 * 60 * 60 * 1000) : null,
        leadTimeDays: quote.leadTimeDays,
        isDemo: quote.isDemo,
        notes: note,
        noteTags: quote.noteTags,
        quoteNo: quote.quoteNo,
        quoteId: quote.id,
        taxRate: quote.taxRate,
        dealContacts: {
          create: quote.dealContacts.map((dc) => ({
            customerContactId: dc.customerContactId,
            freeTextName: dc.freeTextName,
            isPrimary: dc.isPrimary,
          })),
        },
        createdByName: session ? session.fullName : "Sistem Yöneticisi",
        historyJson: [
          {
            action: `Teklifin (${quote.quoteNo}) onaylanmasıyla sipariş oluşturulmuştur.`,
            date: new Date().toISOString(),
            userName: session ? session.fullName : "Sistem Yöneticisi",
            userRole: session ? session.role : "ADMIN",
          }
        ],
        items: {
          create: quote.items.map((it, idx) => ({
            lineNo: it.lineNo ?? lineNoAt(idx),
            description: it.platingCost > 0 ? `${it.description} - kaplama dahil` : it.description,
            productCode: it.productCode || null,
            partyProductCode: it.partyProductCode || null,
            materialId: it.materialId || null,
            materialType: it.materialType || null,
            quantity: it.quantity,
            unitPrice: moneyDec(it.unitPrice),
            partLength: it.partLength || 0,
            cuttingAllowanceMm: it.cuttingAllowanceMm ?? null,
            processingTime: it.processingTime || 0,
            materialChart: it.materialChart || 0,
          })),
        },
        attachments: {
          create: quote.items
            .filter((it) => it.technicalDrawing)
            .map((it) => ({
              fileName: `${quote.quoteNo}-${it.description.substring(0,20)}-cizim`,
              filePath: it.technicalDrawing as string,
              mimeType: "application/octet-stream",
            })),
        },
      },
    });

    const drawings = quote.items.filter((it) => it.technicalDrawing);
    if (drawings.length > 0 && quote.partyType === "MUSTERI" && quote.customerId) {
      await tx.document.createMany({
        data: drawings.map((it) => ({
          name: `${quote.quoteNo} - ${it.description.substring(0, 30)} - Çizim`,
          type: "TEKNIK_CIZIM",
          customerId: quote.customerId,
          orderId: createdOrder.id,
          filePath: it.technicalDrawing as string,
          isDemo: quote.isDemo,
        })),
      });
    }

    let history: Array<{ userName: string; userRole: string; action: string; date: string }> = [];
    try {
      history = (Array.isArray(quote.historyJson) ? quote.historyJson : []) as any[];
    } catch {}
    if (history.length === 0) {
      history.push({
        userName: quote.createdByName ? quote.createdByName.split(" (")[0] : "Sistem Yöneticisi",
        userRole: quote.createdByName && quote.createdByName.includes("(") ? quote.createdByName.split("(")[1].replace(")", "") : "ADMIN",
        action: "Oluşturdu",
        date: quote.createdAt.toISOString(),
      });
    }
    history.push({
      userName: session ? session.fullName : "Sistem Yöneticisi",
      userRole: session ? session.role : "ADMIN",
      action: `Siparişe dönüştürüldü: ${orderNo}`,
      date: new Date().toISOString(),
    });

    await tx.quote.update({ 
      where: { id: quoteId }, 
      data: { 
        status: "KABUL", 
        orderNo, 
        historyJson: history,
      } 
    });
    if (quote.partyType === "TEDARIKCI" && quote.supplierId) {
      await tx.supplier.update({
        where: { id: quote.supplierId },
        data: { lastOrderDate: new Date(), status: "AKTIF" },
      });
    } else if (quote.customerId) {
      await tx.customer.update({
        where: { id: quote.customerId },
        data: { lastOrderDate: new Date(), status: "AKTIF" },
      });
    }
    await tx.customerActivity.create({
      data: {
        customerId: quote.partyType === "MUSTERI" ? quote.customerId : null,
        supplierId: quote.partyType === "TEDARIKCI" ? quote.supplierId : null,
        type: "SIPARIS",
        title: `Teklif siparişe dönüştürüldü: ${orderNo}`,
        detail: quote.quoteNo,
        createdByName: session ? `${session.fullName} (${session.role})` : null,
      },
    });

    autoStockCards = await ensureOrderItemStockCards(tx, {
      orderId: createdOrder.id,
      isDemo: quote.isDemo,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    });
  });

  revalidatePath("/modul/teklif");
  revalidatePath("/modul/siparis");
  revalidatePath("/modul/crm");
  revalidatePath("/modul/stok");
  return { ok: true, orderNo, autoStockCards };
}

export async function updateQuote(id: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { session } = await requireRole(editRolesForModule("teklif"));
  const scope = demoFilter(session);

  let rawItems: unknown[] = [];
  try {
    rawItems = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, error: "Kalemler okunamadı." };
  }

  const parsed = parseQuoteForm(formData, rawItems);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const {
    partyType,
    customerId,
    supplierId,
    currency,
    exchangeRate,
    taxRate,
    paymentTermDays,
    validUntil,
    leadTimeDays,
    source,
    sourceProofText,
    officialDocumentExpected,
    priority,
    notes,
    freightCostTry,
    insuranceCostTry,
    customsCostTry,
    items: trustedItems,
    dealContacts,
  } = parsed.data;

  const quote = await prisma.quote.findFirst({ where: { id, isDemo: scope.isDemo } });
  if (!quote) return { ok: false, error: "Teklif bulunamadı." };

  const partyCheck = await resolveQuoteParty(partyType, customerId, supplierId, scope.isDemo);
  if (!partyCheck.ok) return { ok: false, error: partyCheck.error };

  const totals = await resolveTrustedQuoteTotals({
    items: trustedItems,
    taxRate,
    paymentTermDays,
    currency,
    exchangeRate,
    expenses: { freightCostTry, insuranceCostTry, customsCostTry },
  });
  if (!totals.ok) return { ok: false, error: totals.error };

  const {
    items: serverItems,
    totalAmountInclTax,
    taxRate: safeTaxRate,
    expensesTry,
    taxableBase: orderTotalExclTax,
  } = totals.data;
  const itemData = serverItems.map(toPrismaQuoteItemCreate);
  const totalAmount = totalAmountInclTax;

  const oldQuote = await prisma.quote.findUnique({
    where: { id },
    select: {
      historyJson: true, createdByName: true, createdAt: true, totalAmount: true, taxRate: true,
      source: true, priority: true, items: true,
      freightCostTry: true, insuranceCostTry: true, customsCostTry: true,
    }
  });
  let history: any[] = [];
  try {
    history = (Array.isArray(oldQuote?.historyJson) ? oldQuote?.historyJson : []) as any[];
  } catch {}
  if (history.length === 0 && oldQuote) {
    history.push({
      userName: oldQuote.createdByName ? oldQuote.createdByName.split(" (")[0] : "Sistem Yöneticisi",
      userRole: oldQuote.createdByName && oldQuote.createdByName.includes("(") ? oldQuote.createdByName.split("(")[1].replace(")", "") : "ADMIN",
      action: "Oluşturdu",
      date: oldQuote.createdAt.toISOString(),
    });
  }

  const diffMessages: string[] = [];
  if (oldQuote) {
    if (Number(oldQuote.totalAmount) !== totalAmount) {
      diffMessages.push(`Genel Toplam: ${Number(oldQuote.totalAmount).toLocaleString()} -> ${totalAmount.toLocaleString()}`);
    }
    if (oldQuote.taxRate !== safeTaxRate) {
      diffMessages.push(`KDV: %${oldQuote.taxRate} -> %${safeTaxRate}`);
    }
    if (oldQuote.source !== source) {
      diffMessages.push(`Kaynak: ${oldQuote.source} -> ${source}`);
    }
    if (oldQuote.priority !== priority) {
      diffMessages.push(`Öncelik: ${oldQuote.priority} -> ${priority}`);
    }
    const oldExpenses = {
      freightCostTry: Number(oldQuote.freightCostTry),
      insuranceCostTry: Number(oldQuote.insuranceCostTry),
      customsCostTry: Number(oldQuote.customsCostTry),
    };
    const expenseLabels: Record<keyof typeof oldExpenses, string> = {
      freightCostTry: "Kargo",
      insuranceCostTry: "Sigorta",
      customsCostTry: "Gümrük/Beyanname",
    };
    for (const key of Object.keys(oldExpenses) as (keyof typeof oldExpenses)[]) {
      if (oldExpenses[key] !== expensesTry[key]) {
        diffMessages.push(
          `${expenseLabels[key]}: ${oldExpenses[key].toLocaleString("tr-TR")} TL -> ${expensesTry[key].toLocaleString("tr-TR")} TL`,
        );
      }
    }
    if (oldQuote.items.length !== serverItems.length) {
      diffMessages.push(`Kalem: ${oldQuote.items.length} -> ${serverItems.length} adet`);
    } else {
      for (let i = 0; i < serverItems.length; i++) {
        const oldIt = oldQuote.items[i];
        const newIt = serverItems[i];
        const prefix = `[Kalem ${i + 1}]`;

        if (oldIt.productCode !== newIt.productCode && (oldIt.productCode || newIt.productCode)) {
          diffMessages.push(`${prefix} Ürün Kodu: ${oldIt.productCode || '-'} -> ${newIt.productCode || '-'}`);
        }
        if (oldIt.description !== newIt.description) {
          diffMessages.push(`${prefix} Ürün İsmi: ${oldIt.description || '-'} -> ${newIt.description || '-'}`);
        }
        if (oldIt.quantity !== newIt.quantity) {
          diffMessages.push(`${prefix} Miktar: ${oldIt.quantity} -> ${newIt.quantity}`);
        }
        if (oldIt.materialType !== newIt.materialType) {
          diffMessages.push(`${prefix} Malzeme Tipi: ${oldIt.materialType} -> ${newIt.materialType}`);
        }
        if (Number(oldIt.partLength) !== newIt.partLength) {
          diffMessages.push(`${prefix} İşlenmiş Boy: ${oldIt.partLength} -> ${newIt.partLength}`);
        }
        if (Number(oldIt.cuttingAllowanceMm) !== newIt.cuttingAllowanceMm) {
          diffMessages.push(`${prefix} Kesme Payı: ${oldIt.cuttingAllowanceMm} -> ${newIt.cuttingAllowanceMm}`);
        }
        if (Number(oldIt.materialChart) !== newIt.materialChart) {
          diffMessages.push(`${prefix} Cetvel: ${oldIt.materialChart} -> ${newIt.materialChart}`);
        }
        if (Number(oldIt.processingTime) !== newIt.processingTime) {
          diffMessages.push(`${prefix} İşlem Süresi: ${oldIt.processingTime} -> ${newIt.processingTime}`);
        }
        if (Number(oldIt.materialKgPrice) !== newIt.materialKgPrice) {
          diffMessages.push(`${prefix} Malzeme Fiyatı: ${Number(oldIt.materialKgPrice).toLocaleString()} -> ${newIt.materialKgPrice.toLocaleString()}`);
        }
        if (Number(oldIt.scrapKgPrice) !== newIt.scrapKgPrice) {
          diffMessages.push(`${prefix} Hurda Fiyatı: ${Number(oldIt.scrapKgPrice).toLocaleString()} -> ${newIt.scrapKgPrice.toLocaleString()}`);
        }
        if (Number(oldIt.platingCost) !== newIt.platingCost) {
          diffMessages.push(`${prefix} Kaplama Maliyeti: ${Number(oldIt.platingCost).toLocaleString()} -> ${newIt.platingCost.toLocaleString()}`);
        }
        if (Number(oldIt.unitCost) !== newIt.unitCost) {
          diffMessages.push(`${prefix} Birim Maliyet: ${Number(oldIt.unitCost).toLocaleString()} -> ${newIt.unitCost.toLocaleString()}`);
        }
        if (Number(oldIt.unitPrice) !== newIt.unitPrice) {
          diffMessages.push(`${prefix} Birim Fiyat: ${Number(oldIt.unitPrice).toLocaleString()} -> ${newIt.unitPrice.toLocaleString()}`);
        }
      }
    }
  }

  const actionText = diffMessages.length > 0 ? `REVIZE: ${diffMessages.join(', ')}` : "REVIZE: Düzenlendi";

  history.push({
    userName: session ? session.fullName : "Sistem Yöneticisi",
    userRole: session ? session.role : "ADMIN",
    action: actionText,
    date: new Date().toISOString(),
  });
  const historyJson = history;

  await prisma.$transaction(async (tx) => {
    await tx.quoteItem.deleteMany({ where: { quoteId: id } });
    await tx.dealContact.deleteMany({ where: { quoteId: id } });
    await tx.quote.update({
      where: { id },
      data: {
        partyType,
        customerId: partyType === "MUSTERI" ? customerId : null,
        supplierId: partyType === "TEDARIKCI" ? supplierId : null,
        totalAmount: moneyDec(totalAmount),
        taxRate: safeTaxRate,
        paymentTermDays,
        currency,
        exchangeRate: currency !== "TRY" && exchangeRate ? rateDec(exchangeRate) : null,
        validUntil: validUntil ? new Date(validUntil) : null,
        leadTimeDays: leadTimeDays || 0,
        dealContacts: { create: toDealContactCreateData(dealContacts) },
        source,
        sourceProofText: sourceProofText ?? null,
        officialDocumentExpected,
        priority,
        notes: notes ?? null,
      ...noteTagsData(formData),
        freightCostTry: moneyDec(expensesTry.freightCostTry),
        insuranceCostTry: moneyDec(expensesTry.insuranceCostTry),
        customsCostTry: moneyDec(expensesTry.customsCostTry),
        historyJson,
        items: { create: itemData },
      },
    });

    if (oldQuote) {
      const relatedOrder = await tx.order.findFirst({
        where: { quoteId: id },
        include: { items: true },
      });
      if (relatedOrder) {
        const expensesChanged =
          Number(relatedOrder.freightCostTry) !== expensesTry.freightCostTry ||
          Number(relatedOrder.insuranceCostTry) !== expensesTry.insuranceCostTry ||
          Number(relatedOrder.customsCostTry) !== expensesTry.customsCostTry;
        if (relatedOrder.source !== source || relatedOrder.priority !== priority || expensesChanged) {
          await tx.order.update({
            where: { id: relatedOrder.id },
            data: {
              source,
              priority,
              freightCostTry: moneyDec(expensesTry.freightCostTry),
              insuranceCostTry: moneyDec(expensesTry.insuranceCostTry),
              customsCostTry: moneyDec(expensesTry.customsCostTry),
              totalAmount: moneyDec(orderTotalExclTax),
            },
          });
        }

        const validDescriptions = serverItems.map(it => it.platingCost > 0 ? `${it.description} - kaplama dahil` : it.description);
        
        await tx.orderItem.deleteMany({
          where: {
            orderId: relatedOrder.id,
            description: { notIn: validDescriptions }
          }
        });

        for (const newIt of serverItems) {
          const expectedDesc = newIt.platingCost > 0 ? `${newIt.description} - kaplama dahil` : newIt.description;
          const orderItemToUpdate = relatedOrder.items.find(oi => oi.description === expectedDesc);
          if (orderItemToUpdate) {
             if (
               orderItemToUpdate.quantity !== newIt.quantity || 
               Number(orderItemToUpdate.unitPrice) !== newIt.unitPrice ||
               orderItemToUpdate.productCode !== newIt.productCode ||
               orderItemToUpdate.partyProductCode !== newIt.partyProductCode ||
               orderItemToUpdate.materialId !== newIt.materialId ||
               orderItemToUpdate.materialType !== newIt.materialType ||
               Number(orderItemToUpdate.partLength || 0) !== Number(newIt.partLength || 0) ||
               Number(orderItemToUpdate.cuttingAllowanceMm ?? 0) !== Number(newIt.cuttingAllowanceMm ?? 0) ||
               Number(orderItemToUpdate.processingTime || 0) !== Number(newIt.processingTime || 0) ||
               Number(orderItemToUpdate.materialChart || 0) !== Number(newIt.materialChart || 0)
             ) {
               await tx.orderItem.update({
                 where: { id: orderItemToUpdate.id },
                 data: {
                   productCode: newIt.productCode || null,
                   partyProductCode: newIt.partyProductCode || null,
                   materialId: newIt.materialId || null,
                   materialType: newIt.materialType || null,
                   quantity: newIt.quantity,
                   unitPrice: moneyDec(newIt.unitPrice),
                   partLength: newIt.partLength ? Number(newIt.partLength) : null,
                   cuttingAllowanceMm: newIt.cuttingAllowanceMm ?? null,
                   processingTime: newIt.processingTime ? Number(newIt.processingTime) : null,
                   materialChart: newIt.materialChart ? Number(newIt.materialChart) : null,
                 }
               });
             }
          } else {
             await tx.orderItem.create({
               data: {
                 orderId: relatedOrder.id,
                 lineNo: lineNoAt(relatedOrder.items.length),
                 description: expectedDesc,
                 productCode: newIt.productCode || null,
                 partyProductCode: newIt.partyProductCode || null,
                 materialId: newIt.materialId || null,
                 materialType: newIt.materialType || null,
                 quantity: newIt.quantity,
                 unitPrice: moneyDec(newIt.unitPrice),
                 partLength: newIt.partLength ? Number(newIt.partLength) : null,
                 cuttingAllowanceMm: newIt.cuttingAllowanceMm ?? null,
                 processingTime: newIt.processingTime ? Number(newIt.processingTime) : null,
                 materialChart: newIt.materialChart ? Number(newIt.materialChart) : null,
               }
             });
          }
        }
      }
    }
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function getQuote(id: string) {
  const { session } = await requireRole(editRolesForModule("teklif"));
  const scope = demoFilter(session);
  const quote = await prisma.quote.findFirst({
    where: { id, isDemo: scope.isDemo, deletedAt: null },
    include: {
      items: true,
      dealContacts: { include: { customerContact: { select: { id: true, name: true, title: true } } } },
    },
  });
  if (!quote) return null;

  return {
    ...quote,
    totalAmount: Number(quote.totalAmount),
    exchangeRate: quote.exchangeRate ? Number(quote.exchangeRate) : null,
    marginPct: quote.marginPct ? Number(quote.marginPct) : null,
    freightCostTry: Number(quote.freightCostTry),
    insuranceCostTry: Number(quote.insuranceCostTry),
    customsCostTry: Number(quote.customsCostTry),
  };
}

export async function softDeleteQuote(id: string) {
  const { softDeleteData } = await import("@/lib/soft-delete");
  const { session } = await requireRole(editRolesForModule("teklif"));
  if (session.role !== "ADMIN") return { ok: false, error: "Sadece ADMIN silebilir." };
  const scope = demoFilter(session);

  const quote = await prisma.quote.findFirst({
    where: { id, isDemo: scope.isDemo, deletedAt: null },
  });
  if (!quote) return { ok: false, error: "Teklif bulunamadı." };

  if (quote.orderNo) {
    return {
      ok: false,
      error: `Bu teklif ${quote.orderNo} numaralı siparişe dönüşmüş; siparişe bağlı teklif silinemez.`,
    };
  }

  await prisma.quote.update({ where: { id }, data: softDeleteData() });
  revalidatePath("/modul/teklif");
  return { ok: true };
}
