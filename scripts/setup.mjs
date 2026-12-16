#!/usr/bin/env node
// One-command setup: .env, secrets, Prisma client, database tables and reference data.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");

if (!fs.existsSync(envPath)) {
  fs.copyFileSync(path.join(root, ".env.example"), envPath);
  console.log("Created .env from .env.example");
}

function setIfEmpty(key, value) {
  const text = fs.readFileSync(envPath, "utf8");
  const line = new RegExp(`^${key}=(.*)$`, "m");
  const found = text.match(line);
  if (found && found[1].replace(/["'\s]/g, "")) return;
  const next = found ? text.replace(line, `${key}="${value}"`) : `${text.trimEnd()}\n${key}="${value}"\n`;
  fs.writeFileSync(envPath, next);
  console.log(`Generated ${key}`);
}
setIfEmpty("AUTH_SECRET", randomBytes(32).toString("hex"));

function run(title, command) {
  console.log(`\n${title}`);
  const result = spawnSync(command, { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`\nStopped at: ${title}\nIs PostgreSQL running and is DATABASE_URL in .env correct?`);
    process.exit(result.status ?? 1);
  }
}
run("1/5 Prisma client", "npx prisma generate");
run("2/5 Database tables", "npx prisma migrate deploy");
run("3/5 Roles and expense categories", "npx tsx prisma/seed.ts");
run("4/5 Chart of accounts", "npx tsx prisma/seed-hesap-plani.ts");
run("5/5 Factory calendar and shifts", "npx tsx prisma/seed-capacity.ts");

console.log("\nDone. Run: npm run dev, then open http://localhost:3000 and create the first administrator.");
