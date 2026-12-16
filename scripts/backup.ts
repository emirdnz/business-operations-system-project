import { runBackup } from "../src/lib/backup";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const u = new URL(url);
  if (u.hostname.includes("-pooler")) {
    u.hostname = u.hostname.replace("-pooler", "");
    process.env.DATABASE_URL = u.toString();
    console.log("Switched to the direct Neon address (pg_dump does not work through the pooler).");
  }
  const sonuc = await runBackup("MANUEL");
  if (!sonuc.ok) {
    console.error("Backup failed:", sonuc.error);
    process.exit(1);
  }
  console.log(`Backup saved: ${sonuc.fileName} (${Math.round(sonuc.sizeBytes / 1024)} KB)`);
  process.exit(0);
}

main();
