"use server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { editRolesForModule, withViewer } from "@/lib/roles";
import { idSchema, parseForm } from "@/lib/validation";
import type { UretimTakipDetail } from "@/lib/production-tracking";
import { matchOrderToQuoteItems } from "@/lib/order-quote-match";
import { Prisma } from "@prisma/client";

export async function getUretimTakipDetail(orderId: string): Promise<UretimTakipDetail | null> {
  const { session } = await requireRole(withViewer(editRolesForModule("siparis")));
  const idCheck = parseForm(idSchema, orderId);
  if (!idCheck.ok) return null;

  const scope = demoFilter(session);
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo: scope.isDemo, deletedAt: null },
    include: {
      customer: { select: { companyName: true, phone: true, email: true, contactName: true } },
      supplier: { select: { companyName: true, phone: true, email: true, contactName: true } },
      items: {
        orderBy: [{ lineNo: "asc" }, { id: "asc" }],
        select: {
          id: true,
          lineNo: true,
          description: true,
          productCode: true,
          partyProductCode: true,
          quantity: true,
          partLength: true,
          materialType: true,
          qcApprovedQty: true,
          quantityDelivered: true,
        },
      },
      workOrders: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, workOrderNo: true, status: true, producedQty: true, scrapQty: true },
      },
      qualityChecks: {
        orderBy: { date: "desc" },
        take: 5,
        select: { id: true, result: true, approvedQty: true, inspector: true, date: true },
      },
    },
  });

  if (!order) return null;

  const party = order.customer ?? order.supplier ?? null;

  const drawingQuoteItemIds = new Set<string>();
  let quoteMatch = new Map<string, string>();
  if (order.quoteId) {
    const [qItems, withDrawing] = await Promise.all([
      prisma.quoteItem.findMany({
        where: { quoteId: order.quoteId },
        orderBy: [{ lineNo: "asc" }, { id: "asc" }],
        select: { id: true, lineNo: true, productCode: true, description: true },
      }),
      prisma.quoteItem.findMany({
        where: {
          quoteId: order.quoteId,
          OR: [{ technicalDrawing: { not: null } }, { netWeightCalc: { not: Prisma.AnyNull } }],
        },
        select: { id: true },
      }),
    ]);
    quoteMatch = matchOrderToQuoteItems(order.items, qItems);
    withDrawing.forEach((q) => drawingQuoteItemIds.add(q.id));
  }

  return {
    id: order.id,
    orderNo: order.orderNo,
    status: order.status,
    priority: order.priority,
    dueDate: order.dueDate ? order.dueDate.toISOString() : null,
    notes: order.notes,
    quoteNo: order.quoteNo,
    customerAgreementNo: order.customerAgreementNo,
    party: {
      name: party?.companyName ?? "Bilinmiyor",
      type: order.supplier ? "Tedarikçi" : "Müşteri",
      phone: party?.phone ?? null,
      email: party?.email ?? null,
      contactName: party?.contactName ?? null,
    },
    items: order.items.map((it) => ({
      id: it.id,
      lineNo: it.lineNo ?? null,
      description: it.description,
      productCode: it.productCode,
      partyProductCode: it.partyProductCode,
      quantity: it.quantity,
      partLengthMm: it.partLength ? Number(it.partLength) : null,
      materialType: it.materialType,
      qcApprovedQty: it.qcApprovedQty,
      quantityDelivered: it.quantityDelivered,
      hasDrawing: drawingQuoteItemIds.has(quoteMatch.get(it.id) ?? ""),
    })),
    workOrders: order.workOrders.map((wo) => ({
      id: wo.id,
      workOrderNo: wo.workOrderNo,
      status: wo.status,
      producedQty: wo.producedQty,
      scrapQty: wo.scrapQty,
    })),
    qualityChecks: order.qualityChecks.map((qc) => ({
      id: qc.id,
      result: qc.result,
      approvedQty: qc.approvedQty ?? null,
      inspector: qc.inspector,
      date: qc.date.toISOString(),
    })),
  };
}

export type OrderItemDrawing = {
  title: string;
  calc: unknown | null;
  netWeightGr: number | null;
  technicalDrawing: string | null;
};

export async function getOrderItemDrawing(orderId: string, orderItemId: string): Promise<OrderItemDrawing | null> {
  const { session } = await requireRole(withViewer(editRolesForModule("siparis")));
  if (!parseForm(idSchema, orderId).ok || !parseForm(idSchema, orderItemId).ok) return null;
  const scope = demoFilter(session);
  const order = await prisma.order.findFirst({
    where: { id: orderId, isDemo: scope.isDemo, deletedAt: null },
    select: {
      quoteId: true,
      items: {
        orderBy: [{ lineNo: "asc" }, { id: "asc" }],
        select: { id: true, lineNo: true, productCode: true, description: true },
      },
    },
  });
  if (!order?.quoteId) return null;
  const qItems = await prisma.quoteItem.findMany({
    where: { quoteId: order.quoteId },
    orderBy: [{ lineNo: "asc" }, { id: "asc" }],
    select: { id: true, lineNo: true, productCode: true, description: true },
  });
  const quoteItemId = matchOrderToQuoteItems(order.items, qItems).get(orderItemId);
  if (!quoteItemId) return null;
  const q = await prisma.quoteItem.findUnique({
    where: { id: quoteItemId },
    select: { productCode: true, description: true, netWeightCalc: true, netMachinedWeightGr: true, technicalDrawing: true },
  });
  if (!q) return null;
  return {
    title: [q.productCode, q.description].filter(Boolean).join(" · "),
    calc: q.netWeightCalc ?? null,
    netWeightGr: q.netMachinedWeightGr > 0 ? q.netMachinedWeightGr : null,
    technicalDrawing: q.technicalDrawing ?? null,
  };
}
