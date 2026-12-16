import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const modulDir = path.join(root, "src", "app", "modul");

function read(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

function extractSlugs(source) {
  return [...source.matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]);
}

function extractHubSlugs(navSource) {
  const block = navSource.match(/const SLUG_TO_HUB[\s\S]*?};/);
  if (!block) return [];
  const slugs = [];
  for (const line of block[0].split("\n")) {
    const quoted = line.match(/^\s*"([\w-/]+)":/);
    if (quoted) {
      slugs.push(quoted[1]);
      continue;
    }
    const plain = line.match(/^\s*([\w-]+):/);
    if (plain && plain[1] !== "const" && plain[1] !== "Record") slugs.push(plain[1]);
  }
  return slugs;
}

const modulesSource = read("src/lib/modules.ts");
const navSource = read("src/lib/navigation.ts");

const moduleSlugs = [...new Set(extractSlugs(modulesSource))];
const navSlugs = [...new Set(extractHubSlugs(navSource))];
const hubs = ["satis", "uretim", "stok", "finans", "varlik", "ik", "raporlar", "sistem"];

const fallbackPage = path.join(modulDir, "[slug]", "page.tsx");
const hubPage = path.join(root, "src", "app", "hub", "[hubId]", "page.tsx");

let errors = [];

if (!fs.existsSync(fallbackPage)) {
  errors.push("Eksik fallback route: src/app/modul/[slug]/page.tsx");
}
if (!fs.existsSync(hubPage)) {
  errors.push("Eksik hub route: src/app/hub/[hubId]/page.tsx");
}

for (const slug of moduleSlugs) {
  const dedicated = path.join(modulDir, slug, "page.tsx");
  if (!fs.existsSync(dedicated) && !fs.existsSync(fallbackPage)) {
    errors.push(`Modül sayfası yok: ${slug}`);
  }
}

const virtualSlugs = ["stok-hareketler", "personel-puantaj", "patron-ekrani"];
for (const slug of navSlugs) {
  if (!moduleSlugs.includes(slug) && !virtualSlugs.includes(slug)) {
    errors.push(`navigation.ts slug modules.ts içinde yok: ${slug}`);
  }
}

for (const slug of moduleSlugs) {
  if (!navSlugs.includes(slug)) {
    errors.push(`modules.ts slug navigation.ts SLUG_TO_HUB içinde yok: ${slug}`);
  }
}

for (const hub of hubs) {
  if (!navSource.includes(`id: "${hub}"`)) {
    errors.push(`Hub tanımı eksik: ${hub}`);
  }
}

const stockMovements = path.join(modulDir, "stok", "hareketler", "page.tsx");
if (!fs.existsSync(stockMovements)) {
  errors.push("Stok hareketleri sayfası eksik: modul/stok/hareketler/page.tsx");
}

const extraRoutes = [
  "src/app/modul/crm/[id]/page.tsx",
  "src/app/modul/fatura/yeni/page.tsx",
  "src/app/modul/fatura/[id]/page.tsx",
  "src/app/modul/is-emri/[id]/page.tsx",
  "src/app/modul/personel/[id]/page.tsx",
  "src/app/modul/stok/[id]/page.tsx",
];

for (const route of extraRoutes) {
  if (!fs.existsSync(path.join(root, route))) {
    errors.push(`Alt route eksik: ${route}`);
  }
}

if (errors.length > 0) {
  console.error("smoke:modules BAŞARISIZ\n");
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(`smoke:modules OK — ${moduleSlugs.length} modül, ${hubs.length} hub, ${extraRoutes.length} alt route`);
