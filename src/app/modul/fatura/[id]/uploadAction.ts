"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/roles";
import { saveUpload } from "@/lib/uploads";

const IZINLI_UZANTILAR = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp", ".heic"]);
const EN_BUYUK_BOYUT = 10 * 1024 * 1024;

export async function uploadInvoiceAttachment(invoiceId: string, formData: FormData) {
  await requireRole([...FINANCE_ROLES]);

  if (!/^[a-z0-9]{8,40}$/i.test(invoiceId)) {
    throw new Error("Geçersiz fatura kimliği.");
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { id: true },
  });
  if (!invoice) throw new Error("Fatura bulunamadı.");

  const file = formData.get("file");
  if (!(file instanceof File) || !file.name) {
    throw new Error("Lütfen bir dosya seçin.");
  }

  if (file.size === 0) throw new Error("Dosya boş.");
  if (file.size > EN_BUYUK_BOYUT) {
    throw new Error(`Dosya en fazla ${EN_BUYUK_BOYUT / 1024 / 1024} MB olabilir.`);
  }

  const saved = await saveUpload("invoices", file, {
    prefix: `inv_${invoiceId}`,
    allowed: [...IZINLI_UZANTILAR],
    maxBytes: EN_BUYUK_BOYUT,
  });
  const dbPath = saved.url;
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { attachment: dbPath },
  });

  revalidatePath(`/modul/fatura/${invoiceId}`);
  return { success: true, dbPath };
}
