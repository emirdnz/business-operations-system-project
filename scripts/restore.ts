/**
 * Restores a backup (a .dump made by `npm run backup`) into an EMPTY database.
 *
 * Why a separate script: a backup taken from Neon contains a Neon-only line for every column
 * (`ALTER TABLE ... ALTER COLUMN ... SET (pg_attver=...)`). Plain PostgreSQL does not know this
 * setting. A plain `pg_restore` fails on that line and rolls back the table with it, so no table is
 * created. This script drops those lines and loads the rest in one transaction (all or nothing).
 *
 * Usage:
 *   DATABASE_URL="<new, empty database>" npm run restore -- <backup.dump>
 * It stops if the target has tables: it never writes over a working database.
 * Optional: PG_BIN (the folder of pg_restore and psql).
 */
import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";

async function toolFolder(): Promise<string> {
  if (process.env.PG_BIN?.trim()) return process.env.PG_BIN.trim();
  if (process.platform === "win32") {
    for (const v of [18, 17, 16, 15, 14]) {
      const dir = `C:\\Program Files\\PostgreSQL\\${v}\\bin`;
      try {
        await access(path.join(dir, "pg_restore.exe"));
        return dir;
      } catch {
        // this version is not installed
      }
    }
  }
  return ""; // must be on PATH
}

function connection(url: string) {
  const u = new URL(url);
  return {
    args: ["-h", u.hostname, "-p", u.port || "5432", "-U", decodeURIComponent(u.username), "-d", decodeURIComponent(u.pathname.slice(1))],
    password: decodeURIComponent(u.password),
  };
}

function psqlQuery(psql: string, c: ReturnType<typeof connection>, sql: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(psql, [...c.args, "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { env: { ...process.env, PGPASSWORD: c.password } });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(err.trim() || `psql exit code ${code}`))));
  });
}

const NEON_LINE = /^ALTER TABLE ONLY .+ ALTER COLUMN .+ SET \(pg_attver=\d+\);$/;
const COUNT_SQL = `SELECT count(*) || ' ' || coalesce(sum((xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I', tablename), false, true, '')))[1]::text::bigint), 0) FROM pg_tables WHERE schemaname = 'public'`;

async function main() {
  const file = process.argv[2];
  const url = process.env.DATABASE_URL;
  if (!file || !url) {
    console.error('Usage: DATABASE_URL="<empty database>" npm run restore -- <backup.dump>');
    process.exit(1);
  }
  await access(file);
  const dir = await toolFolder();
  const pgRestore = path.join(dir, process.platform === "win32" && dir ? "pg_restore.exe" : "pg_restore");
  const psql = path.join(dir, process.platform === "win32" && dir ? "psql.exe" : "psql");
  const c = connection(url);

  const tableCount = Number(await psqlQuery(psql, c, "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"));
  if (tableCount > 0) {
    console.error(`The target database is not empty (${tableCount} tables). Nothing was written: create a new, empty database.`);
    process.exit(1);
  }

  const reader = spawn(pgRestore, ["--no-owner", "--no-privileges", "-f", "-", file]);
  const writer = spawn(psql, [...c.args, "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction"], {
    env: { ...process.env, PGPASSWORD: c.password, PGCLIENTENCODING: "UTF8" },
    stdio: ["pipe", "ignore", "pipe"],
  });
  let error = "";
  reader.stderr.on("data", (d) => (error += d));
  writer.stderr.on("data", (d) => (error += d));

  let dropped = 0;
  const lines = createInterface({ input: reader.stdout, crlfDelay: Infinity });
  for await (const line of lines) {
    if (NEON_LINE.test(line)) {
      dropped++;
      continue;
    }
    if (!writer.stdin.write(line + "\n")) await new Promise((r) => writer.stdin.once("drain", r));
  }
  writer.stdin.end();
  const code = await new Promise<number | null>((r) => writer.on("close", r));
  if (code !== 0) {
    console.error("Not restored (nothing was written):", error.trim().slice(0, 800));
    process.exit(1);
  }
  const [tables, rows] = (await psqlQuery(psql, c, COUNT_SQL)).split(" ");
  console.log(`Restored: ${tables} tables, ${rows} rows (${dropped} Neon-only lines dropped).`);
}

main().catch((e) => {
  console.error("Restore error:", e instanceof Error ? e.message : e);
  process.exit(1);
});
