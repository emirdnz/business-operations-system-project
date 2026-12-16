"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { isDemoUser } from "@/lib/demo-scope";
import { runBackup } from "@/lib/backup";

export async function createBackup(): Promise<{ ok: boolean; error?: string; fileName?: string; sizeBytes?: number; files?: number }> {
  const { session } = await requireRole(["ADMIN"]);
  const sonuc = await runBackup("MANUEL", isDemoUser(session));
  revalidatePath("/modul/yedekleme");
  return sonuc.ok
    ? { ok: true, fileName: sonuc.fileName, sizeBytes: sonuc.sizeBytes, files: sonuc.files }
    : { ok: false, error: sonuc.error };
}
