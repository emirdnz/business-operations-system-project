import { randomUUID } from "crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

export function dosyaDeposu(): "disk" | "veritabani" {
  return process.env.FILE_STORAGE?.trim().toLowerCase() === "database" ? "veritabani" : "disk";
}

export const UPLOAD_KINDS = ["personel", "orders", "invoices", "belgeler"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

export function uploadRoot(): string {
  return process.env.UPLOAD_DIR?.trim() || path.join(process.cwd(), "storage", "uploads");
}
const LEGACY_ROOT = () => path.join(process.cwd(), "public", "uploads");

export const DOCUMENT_EXTENSIONS = [
  ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".heic", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt",
  ".dwg", ".dxf", ".step", ".stp", ".iges", ".igs", ".zip",
] as const;

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip",
};
const INLINE = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp"]);

export type SavedUpload = { url: string; fileName: string; diskPath: string; mimeType: string | null };

export async function saveUpload(
  kind: UploadKind,
  file: File,
  opts: { prefix?: string; maxBytes?: number; allowed?: readonly string[] } = {},
): Promise<SavedUpload> {
  const maxBytes = opts.maxBytes ?? 10 * 1024 * 1024;
  const allowed = opts.allowed ?? DOCUMENT_EXTENSIONS;
  if (!(file instanceof File) || !file.name || file.size <= 0) throw new Error("Lütfen bir dosya seçin.");
  if (file.size > maxBytes) throw new Error(`Dosya en fazla ${Math.round(maxBytes / 1024 / 1024)} MB olabilir.`);
  const ext = path.extname(file.name).toLowerCase();
  if (!allowed.includes(ext)) {
    throw new Error(`Bu dosya türü kabul edilmiyor. İzin verilenler: ${allowed.join(", ")}`);
  }
  const prefix = (opts.prefix ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  const stored = `${prefix ? prefix + "_" : ""}${Date.now()}_${randomUUID().slice(0, 12)}${ext}`;
  const veri = Buffer.from(await file.arrayBuffer());
  const url = `/uploads/${kind}/${stored}`;
  const fileName = file.name.slice(0, 200);
  const mimeType = file.type || null;
  if (dosyaDeposu() === "veritabani") {
    await prisma.storedFile.create({ data: { kind, name: stored, data: veri, mimeType, sizeBytes: veri.length } });
    return { url, fileName, diskPath: "", mimeType };
  }
  const dir = path.join(uploadRoot(), kind);
  await mkdir(dir, { recursive: true });
  const diskPath = path.join(dir, stored);
  await writeFile(diskPath, veri);
  return { url, fileName, diskPath, mimeType };
}

export async function deleteUpload(saved: Pick<SavedUpload, "url" | "diskPath">): Promise<void> {
  if (saved.diskPath) {
    await unlink(saved.diskPath).catch(() => {});
    return;
  }
  const m = /^\/uploads\/([^/]+)\/([^/]+)$/.exec(saved.url);
  if (!m) return;
  await prisma.storedFile.deleteMany({ where: { kind: m[1], name: m[2] } }).catch(() => {});
}

export function isSafeUploadName(kind: string, name: string): kind is UploadKind {
  return (UPLOAD_KINDS as readonly string[]).includes(kind) && /^[A-Za-z0-9_.-]{1,200}$/.test(name) && !name.includes("..");
}

export async function readUpload(kind: UploadKind, name: string) {
  for (const kok of [uploadRoot(), LEGACY_ROOT()]) {
    const p = path.join(kok, kind, name);
    if (path.dirname(path.resolve(p)) !== path.resolve(kok, kind)) continue;
    try {
      const s = await stat(p);
      if (!s.isFile()) continue;
      const ext = path.extname(name).toLowerCase();
      return {
        data: await readFile(p),
        contentType: MIME[ext] ?? "application/octet-stream",
        inline: INLINE.has(ext),
      };
    } catch {
    }
  }
  const kayit = await prisma.storedFile
    .findUnique({ where: { kind_name: { kind, name } }, select: { data: true } })
    .catch(() => null);
  if (kayit) {
    const ext = path.extname(name).toLowerCase();
    return { data: Buffer.from(kayit.data), contentType: MIME[ext] ?? "application/octet-stream", inline: INLINE.has(ext) };
  }
  return null;
}
