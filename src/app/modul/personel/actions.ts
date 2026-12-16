"use server";

import { revalidatePath } from "next/cache";
import path from "path";
import { prisma } from "@/lib/prisma";
import { saveUpload } from "@/lib/uploads";
import { softDeleteData } from "@/lib/soft-delete";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { isDemoUser } from "@/lib/demo-scope";
import { createEmployeeSchema, parseForm, idSchema } from "@/lib/validation";
import { z } from "zod";
import {
  DOC_CATEGORIES,
  ALL_KNOWN_CATEGORIES,
  ALL_KNOWN_SLOTS,
  OZLUK_SECTIONS,
  isCvPrimarySlot,
} from "./document-constants";
import { nextPrefixedCode } from "@/lib/next-code";

const updateEmployeeSchema = createEmployeeSchema.extend({
  id: idSchema,
  active: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => {
      if (typeof v === "boolean") return v;
      if (v == null || v === "") return undefined;
      return v === "true" || v === "on" || v === "1";
    }),
});

const upsertDocSchema = z.object({
  employeeId: idSchema,
  category: z
    .string()
    .refine((c) => (ALL_KNOWN_CATEGORIES as readonly string[]).includes(c), "Geçersiz belge bölümü."),
  slot: z
    .string()
    .min(1)
    .refine((s) => (ALL_KNOWN_SLOTS as readonly string[]).includes(s), "Geçersiz belge türü."),
  label: z.string().max(120).optional(),
});

function defaultLabelFor(category: string, slot: string, custom?: string): string {
  if (custom?.trim()) return custom.trim();
  for (const section of OZLUK_SECTIONS) {
    if (section.id !== category) continue;
    const found = section.slots.find((x) => x.slot === slot);
    if (found) return found.label;
  }
  return slot;
}

async function nextEmployeeCode(isDemo: boolean): Promise<string> {
  return nextPrefixedCode(prisma.employee, "PER-", { where: { isDemo } });
}

async function savePersonelFile(file: File | null): Promise<{ fileUrl: string; fileName: string } | null> {
  if (!file || !(file instanceof File) || file.size <= 0 || !file.name) return null;
  const ext = path.extname(file.name).toLowerCase() || ".bin";
  const allowed = [".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".xls", ".xlsx"];
  if (!allowed.includes(ext)) {
    throw new Error("İzin verilen dosya türleri: PDF, DOC, DOCX, JPG, PNG, XLS, XLSX.");
  }
  const saved = await saveUpload("personel", file, { prefix: "per", allowed, maxBytes: 10 * 1024 * 1024 });
  return { fileUrl: saved.url, fileName: saved.fileName };
}

function getFormFile(formData: FormData, key: string): File | null {
  const raw = formData.get(key);
  if (raw instanceof File && raw.size > 0 && raw.name) return raw;
  return null;
}

async function syncResumeUrlFromCv(employeeId: string) {
  const modern = await prisma.employeeDocument.findUnique({
    where: {
      employeeId_category_slot: {
        employeeId,
        category: DOC_CATEGORIES.OTHER,
        slot: "CV",
      },
    },
    select: { fileUrl: true },
  });
  if (modern?.fileUrl) {
    await prisma.employee.update({
      where: { id: employeeId },
      data: { resumeUrl: modern.fileUrl },
    });
    return;
  }
  const legacy = await prisma.employeeDocument.findUnique({
    where: {
      employeeId_category_slot: {
        employeeId,
        category: DOC_CATEGORIES.CV,
        slot: "PRIMARY",
      },
    },
    select: { fileUrl: true },
  });
  await prisma.employee.update({
    where: { id: employeeId },
    data: { resumeUrl: legacy?.fileUrl ?? null },
  });
}

export async function createEmployee(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("personel"));
  const isDemo = isDemoUser(session);
  const parsed = parseForm(createEmployeeSchema, {
    fullName: String(formData.get("fullName") ?? ""),
    title: String(formData.get("title") ?? "") || undefined,
    phone: String(formData.get("phone") ?? "") || undefined,
    email: String(formData.get("email") ?? "") || undefined,
    tcNo: String(formData.get("tcNo") ?? "") || undefined,
    address: String(formData.get("address") ?? "") || undefined,
    resumeUrl: undefined,
    startDate: String(formData.get("startDate") ?? "") || undefined,
    notes: String(formData.get("notes") ?? "") || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  let uploaded: { fileUrl: string; fileName: string } | null = null;
  try {
    uploaded = await savePersonelFile(getFormFile(formData, "resumeFile"));
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Dosya yüklenemedi." };
  }

  const byName = `${session.fullName} (${session.role})`;

  const employee = await prisma.employee.create({
    data: {
      code: await nextEmployeeCode(isDemo),
      fullName: parsed.data.fullName,
      title: parsed.data.title ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email ?? null,
      tcNo: parsed.data.tcNo ?? null,
      address: parsed.data.address ?? null,
      resumeUrl: uploaded?.fileUrl ?? null,
      startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
      notes: parsed.data.notes ?? null,
      isDemo,
      createdByName: byName,
      updatedByName: byName,
    },
  });

  if (uploaded) {
    await prisma.employeeDocument.create({
      data: {
        employeeId: employee.id,
        category: DOC_CATEGORIES.OTHER,
        slot: "CV",
        label: "Özgeçmiş (CV)",
        fileName: uploaded.fileName,
        fileUrl: uploaded.fileUrl,
        uploadedBy: byName,
      },
    });
  }

  revalidatePath("/modul/personel");
  return { ok: true };
}

export async function updateEmployee(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("personel"));

  const parsed = parseForm(updateEmployeeSchema, {
    id: String(formData.get("id") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    title: String(formData.get("title") ?? "") || undefined,
    phone: String(formData.get("phone") ?? "") || undefined,
    email: String(formData.get("email") ?? "") || undefined,
    tcNo: String(formData.get("tcNo") ?? "") || undefined,
    address: String(formData.get("address") ?? "") || undefined,
    startDate: String(formData.get("startDate") ?? "") || undefined,
    notes: String(formData.get("notes") ?? "") || undefined,
    active: String(formData.get("active") ?? "") || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const existing = await prisma.employee.findFirst({
    where: { id: parsed.data.id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) return { ok: false, error: "Personel bulunamadı." };

  await prisma.employee.update({
    where: { id: existing.id },
    data: {
      fullName: parsed.data.fullName,
      title: parsed.data.title ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email ?? null,
      tcNo: parsed.data.tcNo ?? null,
      address: parsed.data.address ?? null,
      startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
      notes: parsed.data.notes ?? null,
      updatedByName: `${session.fullName} (${session.role})`,
      ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
    },
  });

  revalidatePath("/modul/personel");
  revalidatePath(`/modul/personel/${existing.id}`);
  return { ok: true };
}

export async function upsertEmployeeDocument(formData: FormData) {
  const { session } = await requireRole(editRolesForModule("personel"));

  const parsed = parseForm(upsertDocSchema, {
    employeeId: String(formData.get("employeeId") ?? ""),
    category: String(formData.get("category") ?? ""),
    slot: String(formData.get("slot") ?? ""),
    label: String(formData.get("label") ?? "").trim() || undefined,
  });
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const employee = await prisma.employee.findFirst({
    where: { id: parsed.data.employeeId, deletedAt: null },
    select: { id: true },
  });
  if (!employee) return { ok: false, error: "Personel bulunamadı." };

  let uploaded: { fileUrl: string; fileName: string };
  try {
    const file = await savePersonelFile(getFormFile(formData, "file"));
    if (!file) return { ok: false, error: "Dosya seçilmedi." };
    uploaded = file;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Dosya yüklenemedi." };
  }

  const category = parsed.data.category;
  const slot = parsed.data.slot;
  const byName = `${session.fullName} (${session.role})`;
  const defaultLabel = defaultLabelFor(category, slot, parsed.data.label);

  await prisma.employeeDocument.upsert({
    where: {
      employeeId_category_slot: {
        employeeId: employee.id,
        category,
        slot,
      },
    },
    create: {
      employeeId: employee.id,
      category,
      slot,
      label: defaultLabel,
      fileName: uploaded.fileName,
      fileUrl: uploaded.fileUrl,
      uploadedBy: byName,
    },
    update: {
      label: defaultLabel,
      fileName: uploaded.fileName,
      fileUrl: uploaded.fileUrl,
      uploadedBy: byName,
    },
  });

  if (isCvPrimarySlot(category, slot)) {
    await prisma.employee.update({
      where: { id: employee.id },
      data: { resumeUrl: uploaded.fileUrl, updatedByName: byName },
    });
  } else {
    await prisma.employee.update({
      where: { id: employee.id },
      data: { updatedByName: byName },
    });
  }

  revalidatePath("/modul/personel");
  revalidatePath(`/modul/personel/${employee.id}`);
  return { ok: true };
}

export async function deleteEmployeeDocument(documentId: string) {
  const { session } = await requireRole(editRolesForModule("personel"));
  if (session.role !== "ADMIN") {
    return { ok: false, error: "Belge silme yetkisi yok (yalnızca ADMIN)." };
  }
  const idCheck = parseForm(idSchema, documentId);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };

  const doc = await prisma.employeeDocument.findUnique({
    where: { id: documentId },
    select: { id: true, employeeId: true, category: true, slot: true },
  });
  if (!doc) return { ok: false, error: "Belge bulunamadı." };

  const byName = `${session.fullName} (${session.role})`;
  await prisma.employeeDocument.delete({ where: { id: doc.id } });

  if (isCvPrimarySlot(doc.category, doc.slot)) {
    await syncResumeUrlFromCv(doc.employeeId);
  }

  await prisma.employee.update({
    where: { id: doc.employeeId },
    data: { updatedByName: byName },
  });

  revalidatePath("/modul/personel");
  revalidatePath(`/modul/personel/${doc.employeeId}`);
  return { ok: true };
}

export async function toggleEmployeeActive(id: string, active: boolean) {
  const { session } = await requireRole(editRolesForModule("personel"));
  await prisma.employee.update({
    where: { id },
    data: { active, updatedByName: `${session.fullName} (${session.role})` },
  });
  revalidatePath("/modul/personel");
  revalidatePath(`/modul/personel/${id}`);
  return { ok: true };
}

export async function softDeleteEmployee(id: string) {
  const { session } = await requireRole(editRolesForModule("personel"));
  if (session.role !== "ADMIN") {
    return { ok: false, error: "Silme yetkisi yok (yalnızca ADMIN)." };
  }
  const idCheck = parseForm(idSchema, id);
  if (!idCheck.ok) return { ok: false, error: idCheck.error };
  await prisma.employee.update({
    where: { id },
    data: { ...softDeleteData(), updatedByName: `${session.fullName} (${session.role})` },
  });
  revalidatePath("/modul/personel");
  return { ok: true };
}
