"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import { softDeleteData } from "@/lib/soft-delete";
import {
  createCustomerSchema,
  createSupplierSchema,
  updateCustomerSchema,
  updateSupplierSchema,
  parseForm,
  parseBankAccountsJson,
  type CariBankAccountData,
  idSchema,
} from "@/lib/validation";
import { formatPaymentTermActivityLabel } from "@/lib/payment-term";

function formNum(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return v !== null && String(v) !== "" ? String(v) : undefined;
}

type MonthWeekDayInput = {
  paymentTermType: string;
  paymentTermMonths?: number | null;
  paymentTermWeek?: number | null;
  paymentTermWeekday?: number | null;
};

function monthWeekDayData(d: MonthWeekDayInput) {
  const on = d.paymentTermType === "AY_HAFTA";
  return {
    paymentTermMonths: on ? (d.paymentTermMonths ?? null) : null,
    paymentTermWeek: on ? (d.paymentTermWeek ?? null) : null,
    paymentTermWeekday: on ? (d.paymentTermWeekday ?? null) : null,
  };
}

const monthWeekDayOf = (d: Omit<MonthWeekDayInput, "paymentTermType">) => ({
  months: d.paymentTermMonths,
  week: d.paymentTermWeek,
  weekday: d.paymentTermWeekday,
});
import { normalizeSearchText } from "@/lib/search";
import { companyTypeLabel } from "@/lib/company-type";
import { suggestCariAccountCode } from "@/lib/account-code";
import { getCompanySettings } from "@/lib/settings-service";
import type { CrmPdfCompanySettings } from "@/lib/crm-pdf";
import { activitiesToHistory, diffContacts, type HistoryEntry } from "@/lib/cari-history";
import { customerStatus } from "@/lib/constants";
import { withViewer } from "@/lib/role-flags";
import { nextPrefixedCode } from "@/lib/next-code";

async function nextCustomerCode(isDemo: boolean): Promise<string> {
  return nextPrefixedCode(prisma.customer, isDemo ? "DEMO-MUS-" : "MUS-");
}

async function nextSupplierCode(isDemo: boolean): Promise<string> {
  return nextPrefixedCode(prisma.supplier, isDemo ? "DEMO-TED-" : "TED-");
}

async function syncBankAccounts(
  owner: { customerId: string } | { supplierId: string },
  accounts: CariBankAccountData[],
): Promise<boolean> {
  const existing = await prisma.customerBankAccount.findMany({
    where: owner,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, bankName: true, iban: true, branchName: true, branchCode: true, swiftCode: true, currency: true },
  });
  const same =
    existing.length === accounts.length &&
    existing.every(
      (e, i) =>
        (e.bankName ?? null) === accounts[i].bankName &&
        (e.iban ?? null) === accounts[i].iban &&
        (e.branchName ?? null) === accounts[i].branchName &&
        (e.branchCode ?? null) === accounts[i].branchCode &&
        (e.swiftCode ?? null) === accounts[i].swiftCode &&
        e.currency === accounts[i].currency,
    );
  if (same) return false;

  await prisma.$transaction([
    ...accounts.map((a, i) =>
      existing[i]
        ? prisma.customerBankAccount.update({
            where: { id: existing[i].id },
            data: { ...a, sortOrder: i },
          })
        : prisma.customerBankAccount.create({
            data: { ...owner, ...a, sortOrder: i },
          }),
    ),
    ...(existing.length > accounts.length
      ? [prisma.customerBankAccount.deleteMany({ where: { id: { in: existing.slice(accounts.length).map((e) => e.id) } } })]
      : []),
  ]);
  return true;
}

function formToCustomerRaw(formData: FormData) {
  return {
    companyName: String(formData.get("companyName") ?? ""),
    companyType: String(formData.get("companyType") ?? "") || undefined,
    code: String(formData.get("code") ?? "") || undefined,
    sector: String(formData.get("sector") ?? "") || undefined,
    contactName: String(formData.get("contactName") ?? "") || undefined,
    phone: String(formData.get("phone") ?? "") || undefined,
    email: String(formData.get("email") ?? "") || undefined,
    taxNumber: String(formData.get("taxNumber") ?? "") || undefined,
    taxOffice: String(formData.get("taxOffice") ?? "") || undefined,
    address: String(formData.get("address") ?? "") || undefined,
    billingAddress: String(formData.get("billingAddress") ?? "") || undefined,
    shippingAddress: String(formData.get("shippingAddress") ?? "") || undefined,
    status: String(formData.get("status") ?? "POTANSIYEL"),
    segment: String(formData.get("segment") ?? "") || undefined,
    paymentTermDays: String(formData.get("paymentTermDays") ?? "30"),
    paymentTermType: String(formData.get("paymentTermType") ?? "STANDART"),
    paymentTermDayOfMonth: formData.get("paymentTermDayOfMonth") ? String(formData.get("paymentTermDayOfMonth")) : undefined,
    paymentTermMonths: formNum(formData, "paymentTermMonths"),
    paymentTermWeek: formNum(formData, "paymentTermWeek"),
    paymentTermWeekday: formNum(formData, "paymentTermWeekday"),
    bankAccountsJson: String(formData.get("bankAccountsJson") ?? "[]"),
    isExport: ["on", "true", "1"].includes(String(formData.get("isExport") ?? "")),
    notes: String(formData.get("notes") ?? "") || undefined,
    contactsJson: String(formData.get("contactsJson") ?? "[]"),
  };
}

export async function createCustomer(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const scope = demoFilter(session);
  const parsed = parseForm(createCustomerSchema, formToCustomerRaw(formData));
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const bank = parseBankAccountsJson(parsed.data.bankAccountsJson);
  if (!bank.ok) return { ok: false, error: bank.error };

  const code = (parsed.data.code || (await nextCustomerCode(scope.isDemo))).trim();
  const activeExisting = await prisma.customer.findFirst({ where: { code } });
  const deletedExisting = await prisma.customer.findFirst({
    where: { 
      code,
      deletedAt: { not: null }
    }
  });
  if (activeExisting || deletedExisting) {
    return { ok: false, error: "Bu kod silinmiş bir kayıtta veya kullanımda." };
  }

  const accountCode = await suggestCariAccountCode("CUSTOMER", parsed.data.companyName);

  const customer = await prisma.customer.create({
    data: {
      code,
      searchIndex: normalizeSearchText(`${parsed.data.companyName} ${code} ${parsed.data.sector || ""} ${parsed.data.contactName || ""} ${accountCode}`),
      companyName: parsed.data.companyName,
      companyType: parsed.data.companyType ?? null,
      sector: parsed.data.sector ?? null,
      contactName: parsed.data.contactName ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email ?? null,
      taxNumber: parsed.data.taxNumber ?? null,
      taxOffice: parsed.data.taxOffice ?? null,
      accountCode,
      muhasebeKodu: accountCode,
      address: parsed.data.address ?? null,
      billingAddress: parsed.data.billingAddress ?? null,
      shippingAddress: parsed.data.shippingAddress ?? null,
      status: parsed.data.status,
      segment: parsed.data.segment ?? null,
      paymentTermDays: parsed.data.paymentTermDays,
      paymentTermType: parsed.data.paymentTermType,
      paymentTermDayOfMonth: parsed.data.paymentTermDayOfMonth ?? null,
      ...monthWeekDayData(parsed.data),
      isExport: parsed.data.isExport,
      notes: parsed.data.notes ?? null,
      isDemo: scope.isDemo,
    },
  });

  await syncBankAccounts({ customerId: customer.id }, bank.data);

  const rawContacts = JSON.parse(parsed.data.contactsJson || "[]");
  if (Array.isArray(rawContacts) && rawContacts.length > 0) {
    await prisma.customerContact.createMany({
      data: rawContacts.map((c: any) => ({
        customerId: customer.id,
        name: c.name,
        title: c.title || null,
        phone: c.phone || null,
        landline: c.landline || null,
        extension: c.extension || null,
        email: c.email || null,
      })),
    });
  }

  await prisma.customerActivity.create({
    data: {
      customerId: customer.id,
      type: "NOT",
      title: "Cari kart oluşturuldu",
      detail: (() => {
        const d = [];
        d.push(customer.companyName);
        if (parsed.data.companyType) d.push(`Şirket Türü: ${companyTypeLabel(parsed.data.companyType)}`);
        if (parsed.data.sector) d.push(`Sektör: ${parsed.data.sector}`);
        if (parsed.data.taxOffice || parsed.data.taxNumber) d.push(`Vergi: ${parsed.data.taxOffice || "-"} / ${parsed.data.taxNumber || "-"}`);
        if (parsed.data.address) d.push(`Adres: ${parsed.data.address}`);
        d.push(`Vade: ${formatPaymentTermActivityLabel(parsed.data.paymentTermType, parsed.data.paymentTermDays, parsed.data.paymentTermDayOfMonth, monthWeekDayOf(parsed.data))}`);
        if (parsed.data.segment) d.push(`Segment: ${parsed.data.segment}`);
        if (Array.isArray(rawContacts) && rawContacts.length > 0) {
          const cStr = rawContacts.map((c: any) => `${c.name} (${c.title || "-"}): Cep: ${c.phone || "-"}, Sabit: ${c.landline || "-"}, Dhl: ${c.extension || "-"}`).join(" | ");
          d.push(`Yetkililer: ${cStr}`);
        }
        if (parsed.data.notes) d.push(`Not: ${parsed.data.notes}`);
        return d.join(" · ");
      })(),
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });

  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function createSupplier(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const scope = demoFilter(session);
  const parsed = parseForm(createSupplierSchema, {
    companyName: String(formData.get("companyName") ?? ""),
    companyType: String(formData.get("companyType") ?? "") || undefined,
    code: String(formData.get("code") ?? "") || undefined,
    contactName: String(formData.get("contactName") ?? "") || undefined,
    phone: String(formData.get("phone") ?? "") || undefined,
    email: String(formData.get("email") ?? "") || undefined,
    taxNumber: String(formData.get("taxNumber") ?? "") || undefined,
    taxOffice: String(formData.get("taxOffice") ?? "") || undefined,
    address: String(formData.get("address") ?? "") || undefined,
    billingAddress: String(formData.get("billingAddress") ?? "") || undefined,
    shippingAddress: String(formData.get("shippingAddress") ?? "") || undefined,
    segment: String(formData.get("segment") ?? "") || undefined,
    paymentTermDays: String(formData.get("paymentTermDays") ?? "30"),
    paymentTermType: String(formData.get("paymentTermType") ?? "STANDART"),
    paymentTermDayOfMonth: formData.get("paymentTermDayOfMonth") ? String(formData.get("paymentTermDayOfMonth")) : undefined,
    paymentTermMonths: formNum(formData, "paymentTermMonths"),
    paymentTermWeek: formNum(formData, "paymentTermWeek"),
    paymentTermWeekday: formNum(formData, "paymentTermWeekday"),
    bankAccountsJson: String(formData.get("bankAccountsJson") ?? "[]"),
    notes: String(formData.get("notes") ?? "") || undefined,
    contactsJson: String(formData.get("contactsJson") ?? "[]"),
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const bank = parseBankAccountsJson(parsed.data.bankAccountsJson);
  if (!bank.ok) return { ok: false, error: bank.error };

  const code = (parsed.data.code || (await nextSupplierCode(scope.isDemo))).trim();
  const activeExisting = await prisma.supplier.findFirst({ where: { code } });
  const deletedExisting = await prisma.supplier.findFirst({
    where: { 
      code,
      deletedAt: { not: null }
    }
  });
  if (activeExisting || deletedExisting) {
    return { ok: false, error: "Bu kod silinmiş bir kayıtta veya kullanımda." };
  }

  const accountCode = await suggestCariAccountCode("SUPPLIER", parsed.data.companyName);

  const supplier = await prisma.supplier.create({
    data: {
      code,
      searchIndex: normalizeSearchText(`${parsed.data.companyName} ${code} ${parsed.data.contactName || ""} ${accountCode}`),
      companyName: parsed.data.companyName,
      companyType: parsed.data.companyType ?? null,
      contactName: parsed.data.contactName ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email ?? null,
      taxNumber: parsed.data.taxNumber ?? null,
      taxOffice: parsed.data.taxOffice ?? null,
      accountCode,
      muhasebeKodu: accountCode,
      address: parsed.data.address ?? null,
      billingAddress: parsed.data.billingAddress ?? null,
      shippingAddress: parsed.data.shippingAddress ?? null,
      segment: parsed.data.segment ?? null,
      status: parsed.data.status,
      paymentTermDays: parsed.data.paymentTermDays,
      paymentTermType: parsed.data.paymentTermType,
      paymentTermDayOfMonth: parsed.data.paymentTermDayOfMonth ?? null,
      ...monthWeekDayData(parsed.data),
      notes: parsed.data.notes ?? null,
      isDemo: scope.isDemo,
    },
  });

  await syncBankAccounts({ supplierId: supplier.id }, bank.data);

  const rawContacts = JSON.parse(parsed.data.contactsJson || "[]");
  if (Array.isArray(rawContacts) && rawContacts.length > 0) {
    await prisma.customerContact.createMany({
      data: rawContacts.map((c: any) => ({
        supplierId: supplier.id,
        name: c.name,
        title: c.title || null,
        phone: c.phone || null,
        landline: c.landline || null,
        extension: c.extension || null,
        email: c.email || null,
      })),
    });
  }

  await prisma.customerActivity.create({
    data: {
      supplierId: supplier.id,
      type: "NOT",
      title: "Tedarikçi kartı oluşturuldu",
      detail: (() => {
        const d = [];
        d.push(supplier.companyName);
        if (parsed.data.companyType) d.push(`Şirket Türü: ${companyTypeLabel(parsed.data.companyType)}`);
        if (parsed.data.taxOffice || parsed.data.taxNumber) d.push(`Vergi: ${parsed.data.taxOffice || "-"} / ${parsed.data.taxNumber || "-"}`);
        if (parsed.data.address) d.push(`Adres: ${parsed.data.address}`);
        d.push(`Vade: ${formatPaymentTermActivityLabel(parsed.data.paymentTermType, parsed.data.paymentTermDays, parsed.data.paymentTermDayOfMonth, monthWeekDayOf(parsed.data))}`);
        if (parsed.data.segment) d.push(`Segment: ${parsed.data.segment}`);
        if (Array.isArray(rawContacts) && rawContacts.length > 0) {
          const cStr = rawContacts.map((c: any) => `${c.name} (${c.title || "-"}): Cep: ${c.phone || "-"}, Sabit: ${c.landline || "-"}, Dhl: ${c.extension || "-"}`).join(" | ");
          d.push(`Yetkililer: ${cStr}`);
        }
        if (parsed.data.notes) d.push(`Not: ${parsed.data.notes}`);
        return d.join(" · ");
      })(),
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });

  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function updateSupplier(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const parsed = parseForm(updateSupplierSchema, {
    id: String(formData.get("id") ?? ""),
    companyName: String(formData.get("companyName") ?? ""),
    companyType: String(formData.get("companyType") ?? "") || undefined,
    code: String(formData.get("code") ?? "") || undefined,
    contactName: String(formData.get("contactName") ?? "") || undefined,
    phone: String(formData.get("phone") ?? "") || undefined,
    email: String(formData.get("email") ?? "") || undefined,
    taxNumber: String(formData.get("taxNumber") ?? "") || undefined,
    taxOffice: String(formData.get("taxOffice") ?? "") || undefined,
    address: String(formData.get("address") ?? "") || undefined,
    billingAddress: String(formData.get("billingAddress") ?? "") || undefined,
    shippingAddress: String(formData.get("shippingAddress") ?? "") || undefined,
    segment: String(formData.get("segment") ?? "") || undefined,
    paymentTermDays: String(formData.get("paymentTermDays") ?? "30"),
    paymentTermType: String(formData.get("paymentTermType") ?? "STANDART"),
    paymentTermDayOfMonth: formData.get("paymentTermDayOfMonth") ? String(formData.get("paymentTermDayOfMonth")) : undefined,
    paymentTermMonths: formNum(formData, "paymentTermMonths"),
    paymentTermWeek: formNum(formData, "paymentTermWeek"),
    paymentTermWeekday: formNum(formData, "paymentTermWeekday"),
    bankAccountsJson: String(formData.get("bankAccountsJson") ?? "[]"),
    notes: String(formData.get("notes") ?? "") || undefined,
    contactsJson: String(formData.get("contactsJson") ?? "[]"),
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const bank = parseBankAccountsJson(parsed.data.bankAccountsJson);
  if (!bank.ok) return { ok: false, error: bank.error };

  const d = parsed.data;
  const old = await prisma.supplier.findUnique({ where: { id: d.id } });
  const oldContacts = await prisma.customerContact.findMany({ where: { supplierId: d.id }, orderBy: { createdAt: "asc" } });

  await prisma.supplier.update({
    where: { id: d.id },
    data: {
      searchIndex: normalizeSearchText(`${d.companyName} ${d.code || ""} ${d.contactName || ""}`),
      companyName: d.companyName,
      companyType: d.companyType ?? null,
      contactName: d.contactName ?? null,
      phone: d.phone ?? null,
      email: d.email ?? null,
      taxNumber: d.taxNumber ?? null,
      taxOffice: d.taxOffice ?? null,
      address: d.address ?? null,
      billingAddress: d.billingAddress ?? null,
      shippingAddress: d.shippingAddress ?? null,
      segment: d.segment ?? null,
      paymentTermDays: d.paymentTermDays,
      paymentTermType: d.paymentTermType,
      paymentTermDayOfMonth: d.paymentTermDayOfMonth ?? null,
      ...monthWeekDayData(d),
      notes: d.notes ?? null,
    },
  });
  const bankChanged = await syncBankAccounts({ supplierId: d.id }, bank.data);

  const rawContacts = JSON.parse(d.contactsJson || "[]");
  if (Array.isArray(rawContacts)) {
    await prisma.customerContact.deleteMany({ where: { supplierId: d.id } });
    if (rawContacts.length > 0) {
      await prisma.customerContact.createMany({
        data: rawContacts.map((c: any) => ({
          supplierId: d.id,
          name: c.name,
          title: c.title || null,
          phone: c.phone || null,
          landline: c.landline || null,
          extension: c.extension || null,
          email: c.email || null,
        })),
      });
    }
  }

  const changes: string[] = [];
  if (old) {
    if (old.companyName !== d.companyName) changes.push(`Firma Adı: "${old.companyName}" -> "${d.companyName}"`);
    if ((old.companyType ?? "") !== (d.companyType ?? "")) changes.push(`Şirket Türü: "${companyTypeLabel(old.companyType) ?? "—"}" -> "${companyTypeLabel(d.companyType) ?? "—"}"`);
    if ((old.contactName ?? "") !== (d.contactName ?? "")) changes.push(`Yetkili: "${old.contactName ?? "—"}" -> "${d.contactName ?? "—"}"`);
    if ((old.phone ?? "") !== (d.phone ?? "")) changes.push(`Telefon: "${old.phone ?? "—"}" -> "${d.phone ?? "—"}"`);
    if ((old.email ?? "") !== (d.email ?? "")) changes.push(`E-posta: "${old.email ?? "—"}" -> "${d.email ?? "—"}"`);
    if ((old.taxOffice ?? "") !== (d.taxOffice ?? "")) changes.push(`Vergi Dairesi: "${old.taxOffice ?? "—"}" -> "${d.taxOffice ?? "—"}"`);
    if ((old.taxNumber ?? "") !== (d.taxNumber ?? "")) changes.push(`Vergi No: "${old.taxNumber ?? "—"}" -> "${d.taxNumber ?? "—"}"`);
    if ((old.address ?? "") !== (d.address ?? "")) changes.push(`Adres güncellendi`);
    if ((old.billingAddress ?? "") !== (d.billingAddress ?? "")) changes.push(`Fatura Adresi güncellendi`);
    if ((old.shippingAddress ?? "") !== (d.shippingAddress ?? "")) changes.push(`Sevk Adresi güncellendi`);
    if ((old.segment ?? "") !== (d.segment ?? "")) changes.push(`Segment: "${old.segment ?? "—"}" -> "${d.segment ?? "—"}"`);
    const newMwd = monthWeekDayData(d);
    if (
      old.paymentTermDays !== d.paymentTermDays ||
      old.paymentTermType !== d.paymentTermType ||
      old.paymentTermDayOfMonth !== (d.paymentTermDayOfMonth ?? null) ||
      old.paymentTermMonths !== newMwd.paymentTermMonths ||
      old.paymentTermWeek !== newMwd.paymentTermWeek ||
      old.paymentTermWeekday !== newMwd.paymentTermWeekday
    ) {
      const oldText = formatPaymentTermActivityLabel(old.paymentTermType, old.paymentTermDays, old.paymentTermDayOfMonth, monthWeekDayOf(old));
      const newText = formatPaymentTermActivityLabel(d.paymentTermType, d.paymentTermDays, d.paymentTermDayOfMonth, monthWeekDayOf(d));
      changes.push(`Vade: "${oldText}" -> "${newText}"`);
    }
    if ((old.notes ?? "") !== (d.notes ?? "")) changes.push(`Notlar güncellendi`);
  }
  if (bankChanged) changes.push("Banka hesapları güncellendi");
  if (Array.isArray(rawContacts)) changes.push(...diffContacts(oldContacts, rawContacts));

  const detail = changes.length > 0 ? changes.join(" · ") : "Değişiklik yapılmadı";

  await prisma.customerActivity.create({
    data: {
      supplierId: d.id,
      type: "NOT",
      title: "Tedarikçi kartı güncellendi",
      detail,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function updateCustomer(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const parsed = parseForm(updateCustomerSchema, { id: String(formData.get("id") ?? ""), ...formToCustomerRaw(formData) });
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const bank = parseBankAccountsJson(parsed.data.bankAccountsJson);
  if (!bank.ok) return { ok: false, error: bank.error };

  const d = parsed.data;
  const old = await prisma.customer.findUnique({ where: { id: d.id } });
  const oldContacts = await prisma.customerContact.findMany({ where: { customerId: d.id }, orderBy: { createdAt: "asc" } });

  await prisma.customer.update({
    where: { id: d.id },
    data: {
      searchIndex: normalizeSearchText(`${d.companyName} ${d.code || ""} ${d.sector || ""} ${d.contactName || ""}`),
      companyName: d.companyName,
      companyType: d.companyType ?? null,
      sector: d.sector ?? null,
      contactName: d.contactName ?? null,
      phone: d.phone ?? null,
      email: d.email ?? null,
      taxNumber: d.taxNumber ?? null,
      taxOffice: d.taxOffice ?? null,
      address: d.address ?? null,
      billingAddress: d.billingAddress ?? null,
      shippingAddress: d.shippingAddress ?? null,
      status: d.status,
      segment: d.segment ?? null,
      paymentTermDays: d.paymentTermDays,
      paymentTermType: d.paymentTermType,
      paymentTermDayOfMonth: d.paymentTermDayOfMonth ?? null,
      ...monthWeekDayData(d),
      isExport: d.isExport,
      notes: d.notes ?? null,
    },
  });
  const bankChanged = await syncBankAccounts({ customerId: d.id }, bank.data);

  const rawContacts = JSON.parse(parsed.data.contactsJson || "[]");
  await prisma.customerContact.deleteMany({
    where: { customerId: d.id }
  });
  if (Array.isArray(rawContacts) && rawContacts.length > 0) {
    await prisma.customerContact.createMany({
      data: rawContacts.map((c: any) => ({
        customerId: d.id,
        name: c.name,
        title: c.title || null,
        phone: c.phone || null,
        landline: c.landline || null,
        extension: c.extension || null,
        email: c.email || null,
      })),
    });
  }

  const changes: string[] = [];
  if (old) {
    if (old.companyName !== d.companyName) changes.push(`Firma Adı: "${old.companyName}" -> "${d.companyName}"`);
    if ((old.companyType ?? "") !== (d.companyType ?? "")) changes.push(`Şirket Türü: "${companyTypeLabel(old.companyType) ?? "—"}" -> "${companyTypeLabel(d.companyType) ?? "—"}"`);
    if ((old.sector ?? "") !== (d.sector ?? "")) changes.push(`Sektör: "${old.sector ?? "—"}" -> "${d.sector ?? "—"}"`);
    if ((old.contactName ?? "") !== (d.contactName ?? "")) changes.push(`Yetkili: "${old.contactName ?? "—"}" -> "${d.contactName ?? "—"}"`);
    if ((old.phone ?? "") !== (d.phone ?? "")) changes.push(`Telefon: "${old.phone ?? "—"}" -> "${d.phone ?? "—"}"`);
    if ((old.email ?? "") !== (d.email ?? "")) changes.push(`E-posta: "${old.email ?? "—"}" -> "${d.email ?? "—"}"`);
    if ((old.taxOffice ?? "") !== (d.taxOffice ?? "")) changes.push(`Vergi Dairesi: "${old.taxOffice ?? "—"}" -> "${d.taxOffice ?? "—"}"`);
    if ((old.taxNumber ?? "") !== (d.taxNumber ?? "")) changes.push(`Vergi No: "${old.taxNumber ?? "—"}" -> "${d.taxNumber ?? "—"}"`);
    if ((old.address ?? "") !== (d.address ?? "")) changes.push(`Adres güncellendi`);
    if ((old.billingAddress ?? "") !== (d.billingAddress ?? "")) changes.push(`Fatura Adresi güncellendi`);
    if ((old.shippingAddress ?? "") !== (d.shippingAddress ?? "")) changes.push(`Sevk Adresi güncellendi`);
    if (old.status !== d.status) changes.push(`Durum: "${old.status}" -> "${d.status}"`);
    if ((old.segment ?? "") !== (d.segment ?? "")) changes.push(`Segment: "${old.segment ?? "—"}" -> "${d.segment ?? "—"}"`);
    const newMwd = monthWeekDayData(d);
    if (
      old.paymentTermDays !== d.paymentTermDays ||
      old.paymentTermType !== d.paymentTermType ||
      old.paymentTermDayOfMonth !== (d.paymentTermDayOfMonth ?? null) ||
      old.paymentTermMonths !== newMwd.paymentTermMonths ||
      old.paymentTermWeek !== newMwd.paymentTermWeek ||
      old.paymentTermWeekday !== newMwd.paymentTermWeekday
    ) {
      const oldText = formatPaymentTermActivityLabel(old.paymentTermType, old.paymentTermDays, old.paymentTermDayOfMonth, monthWeekDayOf(old));
      const newText = formatPaymentTermActivityLabel(d.paymentTermType, d.paymentTermDays, d.paymentTermDayOfMonth, monthWeekDayOf(d));
      changes.push(`Vade: "${oldText}" -> "${newText}"`);
    }
    if ((old.notes ?? "") !== (d.notes ?? "")) changes.push(`Notlar güncellendi`);
  }
  if (bankChanged) changes.push("Banka hesapları güncellendi");
  if (Array.isArray(rawContacts)) changes.push(...diffContacts(oldContacts, rawContacts));

  const detail = changes.length > 0 ? changes.join(" · ") : "Değişiklik yapılmadı";

  await prisma.customerActivity.create({
    data: {
      customerId: d.id,
      type: "NOT",
      title: "Cari kart güncellendi",
      detail,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function updateCustomerStatus(id: string, status: string) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };
  await prisma.customer.update({ where: { id }, data: { status } });
  await prisma.customerActivity.create({
    data: {
      customerId: id,
      type: "NOT",
      title: "Durum güncellendi",
      detail: status,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function updateSupplierStatus(id: string, status: string) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };
  await prisma.supplier.update({ where: { id }, data: { status } as any });
  await prisma.customerActivity.create({
    data: {
      supplierId: id,
      type: "NOT",
      title: "Durum güncellendi",
      detail: status,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function softDeleteCustomer(id: string) {
  const { session } = await requireRole(editRolesForModule("crm"));
  if (session.role !== "ADMIN") return { ok: false, error: "Sadece ADMIN silebilir." };
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };
  await prisma.customer.update({ where: { id }, data: softDeleteData() });
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function softDeleteSupplier(id: string) {
  const { session } = await requireRole(editRolesForModule("crm"));
  if (session.role !== "ADMIN") return { ok: false, error: "Sadece ADMIN silebilir." };
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };
  await prisma.supplier.update({ where: { id }, data: softDeleteData() });
  revalidatePath("/modul/crm");
  return { ok: true };
}

export async function addCustomerActivity(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("crm"));
  const customerId = String(formData.get("customerId") ?? "").trim() || null;
  const supplierId = String(formData.get("supplierId") ?? "").trim() || null;
  const type = String(formData.get("type") ?? "GORUSME").trim();
  const title = String(formData.get("title") ?? "").trim();
  const detail = String(formData.get("detail") ?? "").trim() || null;
  const reminderDateStr = String(formData.get("reminderDate") ?? "").trim();
  const reminderDate = reminderDateStr ? new Date(reminderDateStr) : null;

  if ((!customerId && !supplierId) || !title) return { ok: false, error: "Başlık zorunludur." };

  await prisma.customerActivity.create({
    data: {
      customerId: customerId || undefined,
      supplierId: supplierId || undefined,
      type,
      title,
      detail,
      reminderDate,
      createdByName: session ? `${session.fullName} (${session.role})` : null,
    },
  });
  const targetId = customerId || supplierId;
  revalidatePath(`/modul/crm/${targetId}`);
  return { ok: true };
}

export async function getCrmExportCompanySettings(): Promise<CrmPdfCompanySettings | null> {
  const { scope } = await requireRole([
    "YONETIM",
    "ADMIN",
    "URETIM_SEFI",
    "DEPO",
    "MUHASEBE",
    "SATIS",
    "IZLEYICI",
  ]);
  const row = await getCompanySettings(scope.isDemo);
  if (!row) return null;
  return {
    companyName: row.companyName,
    address: row.address,
    phone: row.phone,
    email: row.email,
    taxOffice: row.taxOffice,
    taxNumber: row.taxNumber,
    taxNo: row.taxNumber,
    logo: row.logo,
    logoScale: row.logoScale,
  };
}

export async function getCariHistory(kind: "customer" | "supplier", id: string): Promise<HistoryEntry[]> {
  const { session } = await requireRole(withViewer(editRolesForModule("crm")));
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return [];
  const { isDemo } = demoFilter(session);
  const entity =
    kind === "customer"
      ? await prisma.customer.findFirst({ where: { id, isDemo }, select: { createdAt: true } })
      : await prisma.supplier.findFirst({ where: { id, isDemo }, select: { createdAt: true } });
  if (!entity) return [];
  const rows = await prisma.customerActivity.findMany({
    where: kind === "customer" ? { customerId: id } : { supplierId: id },
    orderBy: { createdAt: "asc" },
    select: { title: true, detail: true, createdByName: true, createdAt: true },
  });
  return activitiesToHistory(rows, entity.createdAt, (s) => customerStatus(s)?.label ?? s);
}
