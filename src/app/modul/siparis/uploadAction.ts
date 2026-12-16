"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { editRolesForModule } from "@/lib/roles";
import { saveUpload } from "@/lib/uploads";

export async function uploadOrderAttachment(orderId: string, formData: FormData) {
  await requireRole(editRolesForModule("siparis"));

  const file = formData.get("file") as File;
  if (!file || !file.name) {
    throw new Error("Lütfen bir dosya seçin.");
  }

  const saved = await saveUpload("orders", file, { prefix: "sip" });

  await prisma.orderAttachment.create({
    data: {
      orderId,
      fileName: saved.fileName,
      filePath: saved.url,
    },
  });

  revalidatePath(`/modul/siparis`);
  return { success: true, dbPath: saved.url };
}
