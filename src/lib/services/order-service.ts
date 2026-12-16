import { prisma } from "@/lib/prisma";
import { deleteUpload, saveUpload } from "@/lib/uploads";
import { moneyDec } from "@/lib/money";
import { softDeleteData } from "@/lib/soft-delete";
import { updateOrderStatusSchema, orderStatusEnum } from "@/lib/validation";
import { type z } from "zod";
import { nextOrderNo, nextWorkOrderNo } from "@/lib/sequences";
import { FINISHED_PRODUCT_STOCK_CATEGORY } from "@/lib/delivery-logistics";
import {
  formatProductStockLabel,
  nextProductStockCode,
  ensureOrderItemStockCards,
  type AutoCreatedStockCard,
} from "@/lib/product-stock";
import { lineNoAt } from "@/lib/account-code";
import { toDealContactCreateData } from "@/lib/deal-contacts";
import { creatorLabel } from "@/lib/creator";

type OrderExpenses = { freightCostTry: number; insuranceCostTry: number; customsCostTry: number };

function readExpenses(data: any, fallback?: OrderExpenses): OrderExpenses {
  const pick = (key: keyof OrderExpenses) => {
    const incoming = Number(data?.[key]);
    if (Number.isFinite(incoming) && incoming >= 0 && data?.[key] != null) return incoming;
    return fallback ? fallback[key] : 0;
  };
  return {
    freightCostTry: pick("freightCostTry"),
    insuranceCostTry: pick("insuranceCostTry"),
    customsCostTry: pick("customsCostTry"),
  };
}

function expenseSum(e: OrderExpenses): number {
  return e.freightCostTry + e.insuranceCostTry + e.customsCostTry;
}

function expenseSumInOrderCurrency(e: OrderExpenses, currency: string, fx: number | null): number {
  const total = expenseSum(e);
  if (total <= 0) return 0;
  if (currency === "TRY") return total;
  if (fx && fx > 0) return total / fx;
  return Number.NaN;
}

export class OrderService {
  static async validateOrderItemProductStocks(
    items: { materialId?: string | null; description?: string }[],
    isDemo: boolean,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const ids = [...new Set(items.map((it) => it.materialId).filter(Boolean))] as string[];
    if (ids.length === 0) return { ok: true };

    const stocks = await prisma.material.findMany({
      where: { id: { in: ids }, isDemo, deletedAt: null },
      select: { id: true, category: true, name: true },
    });
    const byId = new Map(stocks.map((s) => [s.id, s]));

    for (const it of items) {
      if (!it.materialId) continue;
      const stock = byId.get(it.materialId);
      if (!stock) return { ok: false, error: "Seçilen mamul stoku bulunamadı." };
      if (stock.category !== FINISHED_PRODUCT_STOCK_CATEGORY) {
        return {
          ok: false,
          error: `"${it.description ?? stock.name}" için hammadde stoku seçilemez. Yalnızca kategori "Ürün" olan mamul stokları bağlanabilir.`,
        };
      }
    }
    return { ok: true };
  }

  static async uploadAttachment(file: File | null): Promise<{ ok: true, data: any } | { ok: false, error: string }> {
    if (!file || file.size === 0) return { ok: true, data: null };
    try {
      const saved = await saveUpload("orders", file, { prefix: "sip" });
      return {
        ok: true,
        data: {
          fileName: saved.fileName,
          filePath: saved.url,
          fullDiskPath: saved.diskPath,
          mimeType: saved.mimeType,
        },
      };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }

  static async createOrder(data: any, session: any, scope: any, file: File | null) {
    const stockCheck = await this.validateOrderItemProductStocks(data.items as any[], scope.isDemo);
    if (!stockCheck.ok) return stockCheck;
    const invalidQty = (data.items as any[]).find((it: any) => !(Number(it.quantity) > 0));
    if (invalidQty) return { ok: false, error: `"${invalidQty.description}" için miktar sıfırdan büyük olmalıdır.` };

    if (data.partyType === "MUSTERI") {
      const customer = await prisma.customer.findFirst({ where: { id: data.customerId, isDemo: scope.isDemo } });
      if (!customer) return { ok: false, error: "Müşteri bulunamadı." };
    } else {
      const supplier = await prisma.supplier.findFirst({ where: { id: data.supplierId, isDemo: scope.isDemo } });
      if (!supplier) return { ok: false, error: "Tedarikçi bulunamadı." };
    }

    const orderNo = await nextOrderNo();
    const expenses = readExpenses(data);
    const expensesInCurrency = expenseSumInOrderCurrency(expenses, data.currency, null);
    if (!Number.isFinite(expensesInCurrency)) {
      return {
        ok: false,
        error:
          `İhracat masrafı TL girilir; ${data.currency} siparişe dönüştürmek için kur gerekiyor. ` +
          `Masrafları teklif üzerinden girin.`,
      };
    }
    const total =
      (data.items as any[]).reduce((sum: number, it: any) => sum + (it.quantity * it.unitPrice), 0) +
      expensesInCurrency;

    const uploadRes = await this.uploadAttachment(file);
    if (!uploadRes.ok) return uploadRes;

    try {
      const { order, autoStockCards } = await prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            orderNo,
            createdByName: session ? session.fullName : "Sistem Yöneticisi",
            historyJson: [
              {
                action: "Sipariş oluşturuldu",
                date: new Date().toISOString(),
                userName: session ? session.fullName : "Sistem Yöneticisi",
                userRole: session ? session.role : "ADMIN",
              },
            ],
            partyType: data.partyType,
            customerId: data.partyType === "MUSTERI" ? data.customerId : null,
            supplierId: data.partyType === "TEDARIKCI" ? data.supplierId : null,
            dealContacts: { create: toDealContactCreateData(data.dealContacts ?? []) },
            status: data.status,
            source: data.source,
            priority: data.priority,
            currency: data.currency,
            totalAmount: moneyDec(total),
            freightCostTry: moneyDec(expenses.freightCostTry),
            insuranceCostTry: moneyDec(expenses.insuranceCostTry),
            customsCostTry: moneyDec(expenses.customsCostTry),
            dueDate: data.dueDate ? new Date(data.dueDate) : null,
            leadTimeDays: data.leadTimeDays,
            notes: data.notes ?? null,
            noteTags: data.noteTags ?? [],
            isDemo: scope.isDemo,
            items: {
              create: (data.items as any[]).map((it, idx) => ({
                lineNo: it.lineNo && it.lineNo > 0 ? Number(it.lineNo) : lineNoAt(idx),
                description: it.description,
                productCode: it.productCode || null,
                partyProductCode: it.partyProductCode || null,
                materialType: it.materialType || null,
                materialId: it.materialId || null,
                quantity: it.quantity,
                unitPrice: moneyDec(it.unitPrice),
                partLength: it.partLength ? Number(it.partLength) : null,
                cuttingAllowanceMm: it.cuttingAllowanceMm ?? null,
                processingTime: it.processingTime ? Number(it.processingTime) : null,
                materialChart: it.materialChart ? Number(it.materialChart) : null,
              })),
            },
            attachments: uploadRes.data ? {
              create: [{
                fileName: uploadRes.data.fileName,
                filePath: uploadRes.data.filePath,
                mimeType: uploadRes.data.mimeType,
              }]
            } : undefined
          },
        });

        const cards = data.status === "ALINDI"
          ? await ensureOrderItemStockCards(tx, { orderId: created.id, isDemo: scope.isDemo, createdByName: creatorLabel(session) })
          : [];

        const activityTitle = `Sipariş oluşturuldu: ${orderNo}`;
        const activityAuthor = session ? `${session.fullName} (${session.role})` : null;

        if (data.partyType === "TEDARIKCI" && data.supplierId) {
          await tx.supplier.update({
            where: { id: data.supplierId },
            data: { lastOrderDate: new Date(), status: "AKTIF" },
          });
          await tx.customerActivity.create({
            data: {
              supplierId: data.supplierId,
              type: "SIPARIS",
              title: activityTitle,
              createdByName: activityAuthor,
            },
          });
        } else if (data.customerId) {
          await tx.customer.update({
            where: { id: data.customerId },
            data: { lastOrderDate: new Date(), status: "AKTIF" },
          });
          await tx.customerActivity.create({
            data: {
              customerId: data.customerId,
              type: "SIPARIS",
              title: activityTitle,
              createdByName: activityAuthor,
            },
          });
        }

        return { order: created, autoStockCards: cards };
      });

      return { ok: true, orderNo, autoStockCards };
    } catch (err: any) {
      if (uploadRes.data) {
        await deleteUpload({ url: uploadRes.data.filePath, diskPath: uploadRes.data.fullDiskPath });
      }
      return { ok: false, error: "Veritabanı hatası: " + err.message };
    }
  }

  static async updateOrder(data: any, session: any, scope: any, file: File | null) {
    const stockCheck = await this.validateOrderItemProductStocks(data.items as any[], scope.isDemo);
    if (!stockCheck.ok) return stockCheck;
    const invalidQty = (data.items as any[]).find((it: any) => !(Number(it.quantity) > 0));
    if (invalidQty) return { ok: false, error: `"${invalidQty.description}" için miktar sıfırdan büyük olmalıdır.` };

    const existing = await prisma.order.findFirst({
      where: { id: data.id, isDemo: scope.isDemo },
      include: { quote: { select: { exchangeRate: true } } },
    });
    if (!existing) return { ok: false, error: "Sipariş bulunamadı." };

    if (data.status === "URETIMDE") {
      const bomCount = await prisma.bom.count({ where: { orderId: data.id } });
      if (bomCount === 0) return { ok: false, error: "MRP/BOM (Ürün Reçetesi) olmadan üretime geçilemez." };
    }

    if (data.status === "KALITE") {
      const allWoCount = await prisma.workOrder.count({ where: { orderId: data.id, deletedAt: null } });
      if (allWoCount === 0) return { ok: false, error: "İş Emri olmadan kalite kontrole geçilemez." };
      const uncompletedWoCount = await prisma.workOrder.count({ where: { orderId: data.id, deletedAt: null, status: { not: "TAMAMLANDI" } } });
      if (uncompletedWoCount > 0) return { ok: false, error: "Tüm İş Emirleri 'Tamamlandı' olmadan kalite kontrole geçilemez." };
    }

    if (["SEVK_BEKLIYOR", "KISMI_TESLIM", "TESLIM"].includes(data.status)) {
      const qcCount = await prisma.qualityCheck.count({ where: { orderId: data.id, result: "GECTI" } });
      if (qcCount === 0) return { ok: false, error: "Kalite kontrol onayı ('Geçti') verilmeden sevkiyata geçilemez." };
    }

    const uploadRes = await this.uploadAttachment(file);
    if (!uploadRes.ok) return uploadRes;

    try {
      const autoStockCards = await prisma.$transaction(async (tx) => {
        const expenses = readExpenses(data, {
          freightCostTry: Number(existing.freightCostTry),
          insuranceCostTry: Number(existing.insuranceCostTry),
          customsCostTry: Number(existing.customsCostTry),
        });
        const orderFx = existing.quote?.exchangeRate ? Number(existing.quote.exchangeRate) : null;
        const expensesInCurrency = expenseSumInOrderCurrency(expenses, data.currency, orderFx);
        if (!Number.isFinite(expensesInCurrency)) {
          throw new Error(
            `Siparişin ${data.currency} kuru okunamadı; TL masraflar (kargo/sigorta/gümrük) ` +
              `çevrilemediği için toplam hesaplanamıyor.`,
          );
        }
        const total =
          (data.items as any[]).reduce((sum: number, it: any) => sum + (it.quantity * it.unitPrice), 0) +
          expensesInCurrency;
        const history = (Array.isArray(existing.historyJson) ? existing.historyJson : []) as any[];

        const diffMessages: string[] = [];
        const headerChanges: { label: string; old: string; new: string }[] = [];
        const pushHeader = (label: string, oldV: any, newV: any) => {
          diffMessages.push(`${label}: ${oldV} -> ${newV}`);
          headerChanges.push({ label, old: String(oldV), new: String(newV) });
        };
        if (existing.source !== data.source) pushHeader("Kaynak", existing.source, data.source);
        if (existing.priority !== data.priority) pushHeader("Öncelik", existing.priority, data.priority);
        if (existing.status !== data.status) pushHeader("Durum", existing.status, data.status);
        if (Number(existing.totalAmount) !== total) pushHeader("Genel Toplam", Number(existing.totalAmount).toLocaleString("tr-TR"), total.toLocaleString("tr-TR"));

        const previousItems = await tx.orderItem.findMany({ where: { orderId: data.id } });
        const prevById = new Map(previousItems.map((i) => [i.id, i]));
        const itemChanges: { description: string; field: string; old: string; new: string }[] = [];
        const qtyChanges: { description: string; oldQty: number; newQty: number }[] = [];

        for (const it of data.items as any[]) {
          const prev = it.id ? prevById.get(it.id) : undefined;
          if (!prev) {
            itemChanges.push({ description: it.description, field: "Kalem", old: "—", new: `Yeni kalem (${it.quantity} adet)` });
            continue;
          }
          if (prev.quantity !== it.quantity) {
            itemChanges.push({ description: it.description, field: "Miktar", old: prev.quantity.toLocaleString("tr-TR"), new: Number(it.quantity).toLocaleString("tr-TR") });
            qtyChanges.push({ description: it.description, oldQty: prev.quantity, newQty: it.quantity });
          }
          if (Number(prev.unitPrice) !== Number(it.unitPrice)) {
            itemChanges.push({ description: it.description, field: "Birim Fiyat", old: Number(prev.unitPrice).toLocaleString("tr-TR"), new: Number(it.unitPrice).toLocaleString("tr-TR") });
          }
          if (prev.description !== it.description) {
            itemChanges.push({ description: prev.description, field: "Açıklama", old: prev.description, new: it.description });
          }
        }
        const incomingIdSet = new Set((data.items as any[]).map((it: any) => it.id).filter(Boolean));
        for (const prev of previousItems) {
          if (!incomingIdSet.has(prev.id)) {
            itemChanges.push({ description: prev.description, field: "Kalem", old: `${prev.quantity} adet`, new: "Silindi" });
          }
        }

        for (const ic of itemChanges) {
          diffMessages.push(`${ic.description} · ${ic.field}: ${ic.old} -> ${ic.new}`);
        }

        history.push({
          action: diffMessages.length > 0 ? `REVIZE: ${diffMessages.join(', ')}` : "REVIZE: Sipariş güncellendi",
          type: "REVIZE",
          changes: headerChanges,
          itemChanges,
          qtyChanges,
          date: new Date().toISOString(),
          userName: session ? session.fullName : "Sistem Yöneticisi",
          userRole: session ? session.role : "ADMIN",
        });

        await tx.dealContact.deleteMany({ where: { orderId: data.id } });
        await tx.order.update({
          where: { id: data.id },
          data: {
            historyJson: history,
            partyType: data.partyType,
            customerId: data.partyType === "MUSTERI" ? data.customerId : null,
            supplierId: data.partyType === "TEDARIKCI" ? data.supplierId : null,
            dealContacts: { create: toDealContactCreateData(data.dealContacts ?? []) },
            status: data.status,
            source: data.source,
            priority: data.priority,
            currency: data.currency,
            totalAmount: moneyDec(total),
            freightCostTry: moneyDec(expenses.freightCostTry),
            insuranceCostTry: moneyDec(expenses.insuranceCostTry),
            customsCostTry: moneyDec(expenses.customsCostTry),
            dueDate: data.dueDate ? new Date(data.dueDate) : null,
            leadTimeDays: data.leadTimeDays,
            notes: data.notes ?? null,
            ...(data.noteTags !== undefined ? { noteTags: data.noteTags } : {}),
            deliveredDate: data.status === "TESLIM" ? existing.deliveredDate ?? new Date() : null,
          },
        });

        const existingItems = await tx.orderItem.findMany({ where: { orderId: data.id } });
        const existingById = new Map(existingItems.map((i) => [i.id, i]));
        const incomingIds = (data.items as any[]).map((it: any) => it.id).filter(Boolean) as string[];

        await tx.orderItem.deleteMany({
          where: { orderId: data.id, ...(incomingIds.length > 0 ? { id: { notIn: incomingIds } } : {}) },
        });

        for (let idx = 0; idx < (data.items as any[]).length; idx++) {
          const it = (data.items as any[])[idx];
          const payload = {
            lineNo: it.lineNo && it.lineNo > 0 ? Number(it.lineNo) : lineNoAt(idx),
            description: it.description,
            productCode: it.productCode || null,
            partyProductCode: it.partyProductCode || null,
            materialType: it.materialType || null,
            materialId: it.materialId || null,
            quantity: it.quantity,
            unitPrice: moneyDec(it.unitPrice),
            partLength: it.partLength ? Number(it.partLength) : null,
            cuttingAllowanceMm: it.cuttingAllowanceMm ?? null,
            processingTime: it.processingTime ? Number(it.processingTime) : null,
            materialChart: it.materialChart ? Number(it.materialChart) : null,
          };

          if (it.id && existingById.has(it.id)) {
            await tx.orderItem.update({ where: { id: it.id }, data: payload });
          } else {
            await tx.orderItem.create({ data: { orderId: data.id, ...payload } });
          }
        }

        const totalItemQty = (data.items as any[]).reduce((sum: number, it: any) => sum + (it.quantity || 0), 0);
        const orderBoms = await tx.bom.findMany({ where: { orderId: data.id, deletedAt: null }, include: { components: true } });
        const norm = (v: string) => v.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
        const nameMatches = (bomName: string, itemDesc: string) => {
          const a = norm(bomName);
          const b = norm(itemDesc);
          return !!a && !!b && (a.includes(b) || b.includes(a));
        };
        for (const bom of orderBoms) {
          const items = data.items as any[];
          const exact = items.filter((it: any) => norm(it.description) === norm(bom.productName));
          const fuzzy = items.filter((it: any) => nameMatches(bom.productName, it.description));
          const matched = exact.length === 1 ? exact[0] : fuzzy.length === 1 ? fuzzy[0] : null;
          const newOutputQty = matched
            ? matched.quantity
            : orderBoms.length === 1 && items.length === 1
              ? totalItemQty
              : null;
          if (newOutputQty != null && bom.outputQty > 0 && bom.outputQty !== newOutputQty) {
            const scale = newOutputQty / bom.outputQty;
            await tx.bom.update({ where: { id: bom.id }, data: { outputQty: newOutputQty } });
            for (const comp of bom.components) {
              await tx.bomComponent.update({ where: { id: comp.id }, data: { quantityPer: comp.quantityPer * scale } });
            }
          }
        }

        if (qtyChanges.length > 0) {
          const revisionSummary = qtyChanges
            .map((q) => `${q.oldQty.toLocaleString("tr-TR")} → ${q.newQty.toLocaleString("tr-TR")} (${q.description})`)
            .join(", ");
          const revisionTag = `[REVİZYON ${new Date().toLocaleDateString("tr-TR")}] Sipariş miktarı değişti: ${revisionSummary}`;

          const workOrders = await tx.workOrder.findMany({
            where: { orderId: data.id, deletedAt: null, status: { not: "IPTAL" } },
          });

          const activeWos = workOrders.filter((w) => w.status === "BEKLIYOR" || w.status === "URETIMDE");
          for (const wo of activeWos) {
            await tx.workOrder.update({
              where: { id: wo.id },
              data: { notes: wo.notes ? `${wo.notes}\n${revisionTag}` : revisionTag },
            });
          }

          const totalIncrease = qtyChanges.reduce((s, q) => s + Math.max(0, q.newQty - q.oldQty), 0);
          if (workOrders.length > 0 && activeWos.length === 0 && totalIncrease > 0) {
            const workOrderNo = await nextWorkOrderNo(tx);
            const refBom = orderBoms.length === 1 ? orderBoms[0] : null;

            const lastWo = workOrders.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
            const refSteps = await tx.routingStep.findMany({
              where: { workOrderId: lastWo.id, isRework: false },
              orderBy: { sequence: "asc" },
              select: { name: true, machineId: true, employeeId: true },
            });
            await tx.workOrder.create({
              data: {
                workOrderNo,
                orderId: data.id,
                bomId: refBom?.id ?? null,
                status: "BEKLIYOR",
                plannedStart: new Date(),
                notes: `Ek üretim — sipariş revizyonu (${revisionSummary}). Ek miktar: ${totalIncrease.toLocaleString("tr-TR")} adet.`,
                steps: {
                  create:
                    refSteps.length > 0
                      ? refSteps.map((s, i) => ({
                          sequence: i + 1,
                          name: `${s.name} (Ek Üretim)`,
                          status: "BEKLIYOR",
                          machineId: s.machineId,
                          employeeId: s.employeeId,
                        }))
                      : [{ sequence: 1, name: "Ek Üretim (Revizyon)", status: "BEKLIYOR" }],
                },
              },
            });
            if (!["ALINDI", "URETIMDE"].includes(data.status)) {
              await tx.order.update({ where: { id: data.id }, data: { status: "URETIMDE" } });
            }
          }

          await tx.notification.create({
            data: {
              type: "SIPARIS_REVIZE",
              title: `Sipariş revize edildi: ${existing.orderNo}`,
              message: `Miktar değişikliği — ${revisionSummary}. İş emri, kalite ve MRP planlarını gözden geçirin.`,
              channel: "UYGULAMA",
              isDemo: scope.isDemo,
            },
          });
        }

        if (existing.quoteId) {
          const quoteItems = await tx.quoteItem.findMany({ where: { quoteId: existing.quoteId } });
          const costlessNewItems: string[] = [];

          for (let idx = 0; idx < (data.items as any[]).length; idx++) {
            const oi = (data.items as any[])[idx];
            const qi = quoteItems.find(q => {
               const expectedDesc = Number(q.platingCost || 0) > 0 ? `${q.description} - kaplama dahil` : q.description;
               return expectedDesc === oi.description;
            });
            if (qi) {
              if (
                 qi.quantity !== oi.quantity || Number(qi.unitPrice) !== oi.unitPrice || qi.productCode !== oi.productCode || qi.materialType !== oi.materialType || qi.lineNo !== lineNoAt(idx) ||
                 Number(qi.partLength || 0) !== Number(oi.partLength || 0) || Number(qi.cuttingAllowanceMm ?? 0) !== Number(oi.cuttingAllowanceMm ?? 0) || Number(qi.processingTime || 0) !== Number(oi.processingTime || 0) || Number(qi.materialChart || 0) !== Number(oi.materialChart || 0)
              ) {
                await tx.quoteItem.update({
                  where: { id: qi.id },
                  data: {
                    lineNo: lineNoAt(idx),
                    quantity: oi.quantity,
                    unitPrice: Number(oi.unitPrice),
                    productCode: oi.productCode || null,
                    ...(oi.materialType ? { materialType: oi.materialType } : {}),
                    partLength: oi.partLength ? Number(oi.partLength) : undefined,
                    cuttingAllowanceMm: oi.cuttingAllowanceMm != null ? Number(oi.cuttingAllowanceMm) : undefined,
                    processingTime: oi.processingTime ? Number(oi.processingTime) : undefined,
                    materialChart: oi.materialChart ? Number(oi.materialChart) : undefined,
                  }
                });
              }
            } else {
               const qiFallback = quoteItems.find(q => q.description === oi.description || (q.productCode && q.productCode === oi.productCode));
               if (qiFallback) {
                 await tx.quoteItem.update({
                   where: { id: qiFallback.id },
                   data: {
                     quantity: oi.quantity,
                     unitPrice: Number(oi.unitPrice),
                     partLength: oi.partLength ? Number(oi.partLength) : undefined,
                     cuttingAllowanceMm: oi.cuttingAllowanceMm != null ? Number(oi.cuttingAllowanceMm) : undefined,
                     processingTime: oi.processingTime ? Number(oi.processingTime) : undefined,
                     materialChart: oi.materialChart ? Number(oi.materialChart) : undefined,
                   }
                 });
               } else {
                 await tx.quoteItem.create({
                   data: {
                     quoteId: existing.quoteId,
                     lineNo: lineNoAt(idx),
                     description: oi.description,
                     productCode: oi.productCode || null,
                     quantity: oi.quantity,
                     materialType: oi.materialType || "OTOMAT",
                     unitPrice: Number(oi.unitPrice),
                     toleranceQty: 0, processingTime: oi.processingTime ? Number(oi.processingTime) : 0, 
                     partLength: oi.partLength ? Number(oi.partLength) : 0,
                     ...(oi.cuttingAllowanceMm != null ? { cuttingAllowanceMm: Number(oi.cuttingAllowanceMm) } : {}),
                     materialChart: oi.materialChart ? Number(oi.materialChart) : 0,
                     materialKgPrice: 0, scrapKgPrice: 0, platingCost: 0, unitCost: 0,
                   }
                 });
                 costlessNewItems.push(oi.description);
               }
            }
          }
          
          const newQuoteItems = await tx.quoteItem.findMany({ where: { quoteId: existing.quoteId } });
          const quoteData = await tx.quote.findUnique({ where: { id: existing.quoteId } });
          if (quoteData) {
            let subtotal = 0;
            for (const q of newQuoteItems) {
              subtotal += Number(q.unitPrice) * q.quantity;
            }

            let quoteHistory = (Array.isArray(quoteData.historyJson) ? quoteData.historyJson : []) as any[];
            if (costlessNewItems.length > 0) {
              quoteHistory = [
                ...quoteHistory,
                {
                  action:
                    `UYARI: Sipariş (${existing.orderNo}) üzerinden eklenen ` +
                    `${costlessNewItems.length} kalem maliyet girdisi olmadan açıldı ` +
                    `(${costlessNewItems.join(", ")}). Hammadde kg fiyatı ve kaplama ` +
                    `bedeli girilmeden bu kalemlerin birim maliyeti hesaplanamaz.`,
                  type: "UYARI",
                  date: new Date().toISOString(),
                  userName: session ? session.fullName : "Sistem Yöneticisi",
                  userRole: session ? session.role : "ADMIN",
                },
              ];
            }
            if (itemChanges.length > 0 || headerChanges.length > 0) {
              const diffText = itemChanges
                .map((ic) => `${ic.description} · ${ic.field}: ${ic.old} -> ${ic.new}`)
                .join(", ");
              quoteHistory = [
                ...quoteHistory,
                {
                  action: `REVIZE: Sipariş (${existing.orderNo}) düzenlemesiyle güncellendi${diffText ? ` — ${diffText}` : ""}`,
                  type: "REVIZE",
                  itemChanges,
                  qtyChanges,
                  date: new Date().toISOString(),
                  userName: session ? session.fullName : "Sistem Yöneticisi",
                  userRole: session ? session.role : "ADMIN",
                },
              ];
            }

            const quoteFx =
              quoteData.currency !== "TRY" && quoteData.exchangeRate && Number(quoteData.exchangeRate) > 0
                ? Number(quoteData.exchangeRate)
                : 1;
            const quoteExpenses =
              (Number(quoteData.freightCostTry) +
                Number(quoteData.insuranceCostTry) +
                Number(quoteData.customsCostTry)) /
              quoteFx;

            await tx.quote.update({
              where: { id: existing.quoteId },
              data: {
                totalAmount: moneyDec((subtotal + quoteExpenses) * (1 + quoteData.taxRate / 100)),
                historyJson: quoteHistory,
              }
            });
          }
        }

        if (uploadRes.data) {
          await tx.orderAttachment.create({
            data: {
              orderId: data.id,
              fileName: uploadRes.data.fileName,
              filePath: uploadRes.data.filePath,
              mimeType: uploadRes.data.mimeType,
            }
          });
        }

        return data.status === "ALINDI" 
          ? ensureOrderItemStockCards(tx, { orderId: data.id, isDemo: scope.isDemo, createdByName: creatorLabel(session) }) 
          : [];
      });

      return { ok: true, orderNo: existing.orderNo, autoStockCards };
    } catch (err: any) {
      if (uploadRes.data) {
        await deleteUpload({ url: uploadRes.data.filePath, diskPath: uploadRes.data.fullDiskPath });
      }
      return { ok: false, error: err.message };
    }
  }

  static async updateOrderStatus(id: string, rawStatus: string, session: any, scope: any, cancellationReason?: string) {
    const parsed = updateOrderStatusSchema.safeParse({ id, status: rawStatus });
    if (!parsed.success) return { ok: false, error: "Geçersiz sipariş durumu." };
    const { status } = parsed.data;
    const existing = await prisma.order.findFirst({ where: { id, isDemo: scope.isDemo } });
    if (!existing) return { ok: false, error: "Sipariş bulunamadı." };

    if (status === "URETIMDE") {
      const bomCount = await prisma.bom.count({ where: { orderId: id } });
      if (bomCount === 0) return { ok: false, error: "MRP/BOM (Ürün Reçetesi) olmadan üretime geçilemez." };
    }

    if (status === "KALITE") {
      const allWoCount = await prisma.workOrder.count({ where: { orderId: id, deletedAt: null } });
      if (allWoCount === 0) return { ok: false, error: "İş Emri olmadan kalite kontrole geçilemez." };
      const uncompletedWoCount = await prisma.workOrder.count({ where: { orderId: id, deletedAt: null, status: { not: "TAMAMLANDI" } } });
      if (uncompletedWoCount > 0) return { ok: false, error: "Tüm İş Emirleri 'Tamamlandı' olmadan kalite kontrole geçilemez." };
    }

    if (["SEVK_BEKLIYOR", "KISMI_TESLIM", "TESLIM"].includes(status)) {
      const qcCount = await prisma.qualityCheck.count({ where: { orderId: id, result: "GECTI" } });
      if (qcCount === 0) return { ok: false, error: "Kalite kontrol onayı ('Geçti') verilmeden sevkiyata geçilemez." };
    }

    const history = (Array.isArray(existing.historyJson) ? existing.historyJson : []) as any[];
    const statusLabels: Record<string, string> = { ALINDI: "Alındı", URETIMDE: "Üretimde", TAMAMLANDI: "Tamamlandı", TESLIM: "Teslim Edildi", IPTAL: "İptal Edildi" };
    
    let actionDesc = `Durum güncellendi: ${statusLabels[status] || status}`;
    if (status === "IPTAL" && cancellationReason) {
      actionDesc += ` (Sebep: ${cancellationReason})`;
    }

    history.push({
      action: actionDesc,
      date: new Date().toISOString(),
      userName: session ? session.fullName : "Sistem Yöneticisi",
      userRole: session ? session.role : "ADMIN",
    });

    const autoStockCards = await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id },
        data: { 
          status, 
          deliveredDate: status === "TESLIM" ? new Date() : null, 
          historyJson: history,
          ...(status === "IPTAL" && cancellationReason ? { cancellationReason } : {})
        },
      });
      return status === "ALINDI" ? ensureOrderItemStockCards(tx, { orderId: id, isDemo: scope.isDemo, createdByName: creatorLabel(session) }) : [];
    });

    return { ok: true, autoStockCards };
  }

  static async softDeleteOrder(id: string, scope: any, actorId?: string) {
    const existing = await prisma.order.findFirst({ where: { id, isDemo: scope.isDemo } });
    if (!existing) return { ok: false, error: "Sipariş bulunamadı." };

    const stoklu = await prisma.stockMovement.count({ where: { orderId: id, deletedAt: null } });
    if (stoklu > 0) {
      return {
        ok: false,
        error: "Bu siparişin stok hareketi var (kalite onayıyla giren ürün / düşülen hammadde). Önce kalite kayıtlarını silin; stok geri alınır, sonra sipariş silinebilir.",
      };
    }
    const [faturali, irsaliyeli] = await Promise.all([
      prisma.invoice.count({
        where: {
          deletedAt: null,
          status: { not: "IPTAL" },
          OR: [{ orderId: id }, { items: { some: { deletedAt: null, orderItem: { orderId: id } } } }],
        },
      }),
      prisma.deliveryNote.count({ where: { orderId: id, deletedAt: null, status: "ONAYLANDI" } }),
    ]);
    if (faturali > 0) {
      return { ok: false, error: "Bu siparişe bağlı fatura var (taslak dahil). Sipariş silinmeden önce fatura iptal edilmeli." };
    }
    if (irsaliyeli > 0) {
      return { ok: false, error: "Bu siparişin onaylı irsaliyesi var (mal çıktı); sipariş silinemez." };
    }

    const stamp = { ...softDeleteData(), ...(actorId ? { deletedBy: actorId } : {}) };

    const counts = await prisma.$transaction(async (tx) => {
      const itemIds = (
        await tx.orderItem.findMany({ where: { orderId: id }, select: { id: true } })
      ).map((i) => i.id);

      const [items, workOrders, qualityChecks, deliveryItems, invoiceItems] = await Promise.all([
        tx.orderItem.updateMany({ where: { orderId: id, deletedAt: null }, data: stamp }),
        tx.workOrder.updateMany({ where: { orderId: id, deletedAt: null }, data: stamp }),
        tx.qualityCheck.updateMany({ where: { orderId: id, deletedAt: null }, data: stamp }),
        itemIds.length
          ? tx.deliveryNoteItem.updateMany({
              where: { orderItemId: { in: itemIds }, deletedAt: null },
              data: stamp,
            })
          : Promise.resolve({ count: 0 }),
        itemIds.length
          ? tx.invoiceItem.updateMany({
              where: { orderItemId: { in: itemIds }, deletedAt: null },
              data: stamp,
            })
          : Promise.resolve({ count: 0 }),
      ]);

      await tx.order.update({ where: { id }, data: softDeleteData() });

      return {
        kalem: items.count,
        isEmri: workOrders.count,
        kalite: qualityChecks.count,
        irsaliyeKalemi: deliveryItems.count,
        faturaKalemi: invoiceItems.count,
      };
    });

    return { ok: true, counts };
  }

  static async startProductionFlow(orderId: string, workOrderData: any, session: any, scope: any) {
    const order = await prisma.order.findFirst({ where: { id: orderId, isDemo: scope.isDemo } });
    if (!order) return { ok: false, error: "Sipariş bulunamadı." };

    const itemRouting = workOrderData.itemRouting || {};
    const routingEntries = Object.entries(itemRouting) as [string, any][];

    if (routingEntries.length === 0) {
      return { ok: false, error: "Geçerli bir üretim rotası bulunamadı." };
    }

    const allMachineIds = [...new Set(routingEntries.flatMap(([, r]) => r.machineIds ?? []))] as string[];
    const machineRows = allMachineIds.length
      ? await prisma.machine.findMany({
          where: { id: { in: allMachineIds } },
          select: { id: true, name: true, model: true },
        })
      : [];
    const machineName = new Map(
      machineRows.map((m) => [m.id, `${m.name} ${m.model ?? ""}`.trim()]),
    );

    try {
      await prisma.$transaction(async (tx) => {
        const history = (Array.isArray(order.historyJson) ? order.historyJson : []) as any[];
        history.push({
          action: `Durum güncellendi: Üretimde (Üretime Hazırlık Sihirbazı üzerinden)`,
          date: new Date().toISOString(),
          userName: session.fullName,
          userRole: session.role,
        });
        const claimed = await tx.order.updateMany({
          where: { id: order.id, status: "ALINDI" },
          data: { status: "URETIMDE", historyJson: history },
        });
        if (claimed.count === 0) {
          throw new Error("Sipariş \"Alındı\" durumunda değil — üretime hazırlık bu sipariş için zaten yapılmış.");
        }

        const itemIds = routingEntries.map(([itemId]) => itemId);
        const ownItems = await tx.orderItem.findMany({
          where: { id: { in: itemIds }, orderId: order.id },
          select: { id: true },
        });
        if (ownItems.length !== new Set(itemIds).size) {
          throw new Error("Rotada bu siparişe ait olmayan (ya da silinmiş) bir kalem var.");
        }
        const existing = await tx.workOrder.findMany({
          where: { orderItemId: { in: itemIds }, deletedAt: null, status: { not: "IPTAL" } },
          select: { workOrderNo: true },
        });
        if (existing.length > 0) {
          throw new Error(`Bu kalemlerin iş emri zaten açık: ${existing.map((w) => w.workOrderNo).join(", ")}.`);
        }

        for (const [itemId, routing] of routingEntries) {
          const workOrderNo = await nextWorkOrderNo(tx);
          await tx.workOrder.create({
            data: {
              workOrderNo,
              orderId: order.id,
              orderItemId: itemId,
              bomId: routing.bomId || null,
              plannedStart: routing.startDate ? new Date(routing.startDate) : new Date(),
              plannedEnd: routing.endDate ? new Date(routing.endDate) : null,
              notes: routing.notes,
              status: "BEKLIYOR",
              steps: {
                create: routing.machineIds?.length > 0
                  ? routing.machineIds.map((mId: string, index: number) => ({
                      sequence: index + 1,
                      name: machineName.get(mId)
                        ? `${index + 1} · ${machineName.get(mId)}`
                        : `Üretim Adımı ${index + 1}`,
                      status: "BEKLIYOR",
                      machineId: mId,
                      employeeId: routing.operatorIds?.[index] || routing.operatorIds?.[0] || null,
                    }))
                  : [{ sequence: 1, name: "Üretim", status: "BEKLIYOR" }]
              }
            },
          });
        }
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || "Bir hata oluştu." };
    }
  }

  static async getBomDetails(bomId: string, scope: any) {
    const bom = await prisma.bom.findFirst({
      where: { id: bomId, isDemo: scope.isDemo },
      include: {
        components: { include: { material: { select: { id: true, name: true, unit: true, currentStock: true } } } }
      }
    });

    if (!bom) return null;
    return {
      id: bom.id, code: bom.code, productName: bom.productName, outputQty: bom.outputQty,
      components: bom.components.map(c => ({
        materialId: c.material.id, materialName: c.material.name, unit: c.material.unit,
        quantityPer: c.quantityPer, currentStock: c.material.currentStock,
      }))
    };
  }

  static async createQuickProductStock(data: any, scope: any, createdByName: string | null = null) {
    if (!data.name) return { ok: false, error: "Mamul adı zorunludur." };
    if (data.name.length > 120) return { ok: false, error: "Mamul adı çok uzun." };

    try {
      const material = await prisma.$transaction(async (tx) => {
        const code = await nextProductStockCode(tx);
        return tx.material.create({
          data: {
            code, name: data.name, category: FINISHED_PRODUCT_STOCK_CATEGORY, unit: data.unit,
            currentStock: 0, criticalLevel: 0,
            notes: data.productCode ? `Sipariş ürün kodu: ${data.productCode}` : null,
            partyProductCode: data.partyProductCode || null,
            createdByName,
            isDemo: scope.isDemo,
          },
        });
      });
      return { ok: true, id: material.id, code: material.code, label: formatProductStockLabel(material) };
    } catch (err: any) {
      return { ok: false, error: err.message || "Mamul kartı oluşturulamadı." };
    }
  }
}
