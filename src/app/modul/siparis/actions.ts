"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { createOrderSchema, updateOrderSchema, parseForm, idSchema } from "@/lib/validation";
import { parseDealContactsJson } from "@/lib/deal-contacts";
import { OrderService } from "@/lib/services/order-service";
import { creatorLabel } from "@/lib/creator";
import { parseNoteTagsJson } from "@/lib/note-tags";

function parseItems(formData: FormData) {
  try { return JSON.parse(String(formData.get("items") || "[]")); } 
  catch { return []; }
}

function orderFormRaw(formData: FormData) {
  return {
    partyType: String(formData.get("partyType") ?? "MUSTERI"),
    customerId: String(formData.get("customerId") ?? "") || undefined,
    supplierId: String(formData.get("supplierId") ?? "") || undefined,
    dealContacts: parseDealContactsJson(formData.get("dealContacts")),
    description: String(formData.get("description") ?? ""),
    quantity: Number(formData.get("quantity") ?? 0),
    unitPrice: Number(formData.get("unitPrice") ?? 0),
    status: String(formData.get("status") ?? "ALINDI"),
    source: String(formData.get("source") ?? "MANUEL"),
    priority: String(formData.get("priority") ?? "NORMAL"),
    currency: String(formData.get("currency") ?? "TRY"),
    dueDate: String(formData.get("dueDate") ?? "") || undefined,
    leadTimeDays: Number(formData.get("leadTimeDays") ?? "0"),
    notes: String(formData.get("notes") ?? "").trim() || undefined,
    noteTags: parseNoteTagsJson(formData.get("noteTagsJson")),
  };
}

export async function createOrder(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("siparis"));
  const scope = demoFilter(session);

  const parsed = parseForm(createOrderSchema, { ...orderFormRaw(formData), items: parseItems(formData) });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const file = formData.get("attachment") as File | null;
  const result = await OrderService.createOrder(parsed.data, session, scope, file);

  if (result.ok) {
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/crm");
    revalidatePath("/modul/stok");
    revalidatePath("/");
  }
  return result;
}

export async function updateOrder(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("siparis"));
  const scope = demoFilter(session);

  const parsed = parseForm(updateOrderSchema, { id: String(formData.get("id") ?? ""), ...orderFormRaw(formData), items: parseItems(formData) });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const file = formData.get("attachment") as File | null;
  const result = await OrderService.updateOrder(parsed.data, session, scope, file);

  if (result.ok) {
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/stok");
  }
  return result;
}

export async function updateOrderStatus(id: string, status: string, cancellationReason?: string) {
  const { session } = await requireRole(editRolesForModule("siparis"));
  if (!session) return { ok: false, error: "Yetkisiz işlem." };
  
  const result = await OrderService.updateOrderStatus(id, status, session, demoFilter(session), cancellationReason);

  if (result.ok) {
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/stok");
    revalidatePath("/modul/uretim-takip");
  }
  return result;
}

export async function softDeleteOrder(id: string) {
  const { session } = await requireRole(editRolesForModule("siparis"));
  if (!session) return { ok: false, error: "Yetkisiz işlem." };

  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };

  const result = await OrderService.softDeleteOrder(id, demoFilter(session), session.id as string);

  if (result.ok) {
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/is-emri");
    revalidatePath("/modul/kalite");
    revalidatePath("/modul/teslimat");
    revalidatePath("/modul/fatura");
    revalidatePath("/modul/uretim-takip");
  }
  return result;
}

export async function startProductionFlow(orderId: string, workOrderData: any) {
  const { session } = await requireRole(editRolesForModule("siparis"));
  if (!session) return { ok: false, error: "Yetkisiz işlem." };

  const result = await OrderService.startProductionFlow(orderId, workOrderData, session, demoFilter(session));
  
  if (result.ok) {
    revalidatePath("/modul/siparis");
    revalidatePath("/modul/is-emri");
  }
  return result;
}

export async function getBomDetails(bomId: string) {
  const { session } = await requireRole(editRolesForModule("siparis"));
  if (!session) return null;
  
  return OrderService.getBomDetails(bomId, demoFilter(session));
}

export async function createQuickProductStock(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("siparis"));

  const data = {
    name: String(formData.get("name") ?? "").trim(),
    productCode: String(formData.get("productCode") ?? "").trim(),
    partyProductCode: String(formData.get("partyProductCode") ?? "").trim(),
    unit: String(formData.get("unit") ?? "adet").trim() || "adet",
  };

  const result = await OrderService.createQuickProductStock(data, demoFilter(session), creatorLabel(session));
  
  if (result.ok) {
    revalidatePath("/modul/stok");
    revalidatePath("/modul/siparis");
  }
  return result;
}
