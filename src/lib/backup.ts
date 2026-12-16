import { execFile } from "node:child_process";
import { access, copyFile, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { prisma } from "@/lib/prisma";
import { UPLOAD_KINDS, uploadRoot } from "@/lib/uploads";

const execFileAsync = promisify(execFile);

export function backupRoot(): string {
  return process.env.BACKUP_DIR?.trim() || path.join(process.cwd(), "storage", "backups");
}

export const BACKUP_FILE_RE = /^yedek-[A-Za-z0-9_-]{1,80}\.dump$/;

async function pgDumpPath(): Promise<string> {
  if (process.env.PG_DUMP_PATH?.trim()) return process.env.PG_DUMP_PATH.trim();
  if (process.platform === "win32") {
    for (const v of [18, 17, 16, 15, 14]) {
      const p = `C:\\Program Files\\PostgreSQL\\${v}\\bin\\pg_dump.exe`;
      try {
        await access(p);
        return p;
      } catch {
      }
    }
  }
  return "pg_dump";
}

function baglanti(url: string) {
  const u = new URL(url);
  const veritabani = decodeURIComponent(u.pathname.replace(/^\//, ""));
  return {
    veritabani,
    args: ["-h", u.hostname, "-p", u.port || "5432", "-U", decodeURIComponent(u.username), "-d", veritabani],
    sifre: decodeURIComponent(u.password),
  };
}

function damga(d = new Date()): string {
  const iki = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}_${iki(d.getHours())}${iki(d.getMinutes())}${iki(d.getSeconds())}`;
}

async function dosyalariAynala(hedefKok: string): Promise<number> {
  let sayi = 0;
  const kaynaklar = [uploadRoot(), path.join(process.cwd(), "public", "uploads")];
  for (const tur of UPLOAD_KINDS) {
    const hedef = path.join(hedefKok, tur);
    await mkdir(hedef, { recursive: true });
    const mevcut = new Set(await readdir(hedef).catch(() => [] as string[]));
    for (const kok of kaynaklar) {
      const adlar = await readdir(path.join(kok, tur)).catch(() => [] as string[]);
      for (const ad of adlar) {
        if (mevcut.has(ad)) continue;
        const kaynak = path.join(kok, tur, ad);
        if (!(await stat(kaynak).catch(() => null))?.isFile()) continue;
        await copyFile(kaynak, path.join(hedef, ad));
        mevcut.add(ad);
        sayi += 1;
      }
    }
  }
  return sayi;
}

export type BackupResult = { ok: true; fileName: string; sizeBytes: number; files: number } | { ok: false; error: string };

export async function runBackup(type: "MANUEL" | "OTOMATIK", isDemo = false): Promise<BackupResult> {
  try {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL tanımlı değil.");
    const { veritabani, args, sifre } = baglanti(url);
    const kok = backupRoot();
    await mkdir(kok, { recursive: true });
    const fileName = `yedek-${veritabani.replace(/[^A-Za-z0-9_-]/g, "")}-${damga()}.dump`;
    const hedef = path.join(kok, fileName);

    try {
      await execFileAsync(await pgDumpPath(), [...args, "-Fc", "-Z", "6", "--no-owner", "-f", hedef], {
        env: { ...process.env, PGPASSWORD: sifre },
        timeout: 30 * 60 * 1000,
        windowsHide: true,
        maxBuffer: 10 * 1024 * 1024,
      });
    } catch (e) {
      const err = e as { code?: string; stderr?: string; message?: string };
      if (err.code === "ENOENT") {
        throw new Error("pg_dump bulunamadı. Sunucuya PostgreSQL istemci araçlarını kurun ya da PG_DUMP_PATH ortam değişkenini verin.");
      }
      throw new Error((err.stderr || err.message || "pg_dump hatası").trim().slice(0, 500));
    }

    const boyut = (await stat(hedef)).size;
    const dosyalar = await dosyalariAynala(path.join(kok, "dosyalar"));
    await prisma.backupLog.create({
      data: {
        fileName,
        sizeBytes: Math.min(boyut, 2_147_483_647),
        type,
        status: "BASARILI",
        message: dosyalar > 0 ? `${dosyalar} yeni belge dosyası yedeğe kopyalandı.` : null,
        isDemo,
      },
    });
    return { ok: true, fileName, sizeBytes: boyut, files: dosyalar };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bilinmeyen hata";
    await prisma.backupLog
      .create({ data: { fileName: "-", sizeBytes: 0, type, status: "HATA", message, isDemo } })
      .catch(() => {});
    return { ok: false, error: message };
  }
}

export async function backupFilePath(name: string): Promise<string | null> {
  if (!BACKUP_FILE_RE.test(name)) return null;
  const p = path.join(backupRoot(), name);
  const s = await stat(p).catch(() => null);
  return s?.isFile() ? p : null;
}

const SAAT = () => Math.min(23, Math.max(0, Number(process.env.AUTO_BACKUP_HOUR ?? 2) || 0));

function sonrakiCalisma(simdi = new Date()): number {
  const hedef = new Date(simdi);
  hedef.setHours(SAAT(), 0, 0, 0);
  if (hedef.getTime() <= simdi.getTime()) hedef.setDate(hedef.getDate() + 1);
  return hedef.getTime() - simdi.getTime();
}

export function startBackupScheduler() {
  const g = globalThis as typeof globalThis & { __erpYedekZamanlayici?: boolean };
  if (g.__erpYedekZamanlayici) return;
  g.__erpYedekZamanlayici = true;

  const planla = () => {
    setTimeout(async () => {
      await runBackup("OTOMATIK").catch(() => {});
      planla();
    }, sonrakiCalisma()).unref?.();
  };
  planla();

  setTimeout(async () => {
    const son = await prisma.backupLog
      .findFirst({ where: { type: "OTOMATIK", status: "BASARILI" }, orderBy: { createdAt: "desc" } })
      .catch(() => null);
    if (!son || Date.now() - son.createdAt.getTime() > 26 * 3600 * 1000) {
      await runBackup("OTOMATIK").catch(() => {});
    }
  }, 2 * 60 * 1000).unref?.();
}
