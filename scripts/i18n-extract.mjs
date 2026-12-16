#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "src");
const DICT = path.join(SRC, "lib", "i18n", "en-screen.json");
const MISSING = path.join(ROOT, "scripts", "i18n-missing.txt");

const TR_CHARS = /[ğüşıöçĞÜŞİÖÇâÂ]/;
const UI_NAMES = new Set([
  "placeholder", "title", "aria-label", "alt", "label", "description", "tooltip", "message",
  "subtitle", "hint", "helperText", "text", "heading", "caption", "emptyText", "emptyMessage",
  "confirmText", "cancelText", "confirmLabel", "cancelLabel", "error", "header", "shortTitle",
  "menuTitle", "sublabel", "unit", "badge", "help",
]);
const SKIP_ATTRS = new Set([
  "className", "href", "src", "key", "id", "type", "name", "value", "htmlFor", "role", "target",
  "rel", "method", "encType", "accept", "autoComplete", "inputMode", "pattern", "lang", "dir",
  "form", "action", "style", "defaultValue", "data-testid",
]);

const SKIP_FILE =
  /[\\/](yazdir)[\\/]|[\\/]lib[\\/]([^\\/]*-(print|pdf|export)|print-kernel|excel-logo|invoice-excel-import|luca-schema)\.ts$/i;

const ENTITIES = {
  "&apos;": "'", "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ",
  "&copy;": "©", "&rarr;": "→", "&larr;": "←", "&middot;": "·", "&times;": "×", "&hellip;": "…",
};
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&[a-z]+;/g, (m) => ENTITIES[m] ?? m);
const collapse = (s) => s.replace(/\s+/g, " ").trim();
const looksLikeMarkup = (s) =>
  /\{[^{}]*:[^{}]*;/.test(s) || /<\/?[a-z][a-z0-9]*(\s[^>]*)?\/?>/i.test(s) || /\d+px\b|rgba?\(|\brepeat\(/i.test(s);
const hasLetter = (s) => /\p{L}/u.test(s);
const CLASS_TOKEN = /^!?[a-z0-9]+(?:[-:/\[\]#@=.%][a-z0-9\-:/\[\]#@=.%()]*)+$/;
const isClassLike = (t) =>
  /^[!\[\]&>:a-z0-9\-/.%()#=@§]+$/.test(t) && /[a-z0-9]-[a-z0-9[]|:[a-z]|--/.test(t);
const CSS_WORDS =
  /^(group|relative|absolute|fixed|sticky|static|truncate|flex|block|hidden|inline|grid|transition|border|rounded|shadow|ring|peer|italic|underline|uppercase|capitalize|antialiased)$/;
const TECHNICAL =
  /^(SELECT|INSERT|UPDATE|DELETE)\b|\bFROM "|attachment;|inline;|^data:|\.(pdf|xlsx|csv|txt|png|jpg)\b|\[\^|\\s|\brotate\(|\bSUM\(/;
const looksLikeCode = (s) => {
  if (TR_CHARS.test(s)) return false;
  if (/^[A-Z0-9_]+$/.test(s) || /^\/[a-z]|^https?:|^\.\.?\//.test(s)) return true;
  if (!/^[a-z0-9_\-:/.\[\]#@=&?%(),!*+ ]+$/.test(s)) return false;
  const tokens = s.trim().split(/\s+/);
  if (tokens.length === 1) return true;
  return tokens.filter((t) => CLASS_TOKEN.test(t)).length * 2 >= tokens.length;
};
const looksLikeText = (s) =>
  TR_CHARS.test(s) || /^[A-ZÇĞİÖŞÜ][\p{Ll}]+([ ,.;:!?'’\-–—&/()]+[\p{L}0-9_]+)*[.!?…:)]*$/u.test(s) || /\p{Ll}{2,} \p{Ll}{2,}/u.test(s);

function listFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p.includes(path.join("lib", "i18n"))) continue;
      listFiles(p, out);
    } else if (/\.(tsx?|mts)$/.test(e.name) && !e.name.endsWith(".d.ts") && !SKIP_FILE.test(p)) out.push(p);
  }
  return out;
}

function attrName(node) {
  let n = node.parent;
  for (let i = 0; i < 4 && n; i++, n = n.parent) {
    if (ts.isJsxAttribute(n)) return { kind: "attr", name: n.name.getText() };
    if (ts.isPropertyAssignment(n)) return { kind: "prop", name: n.name.getText().replace(/["']/g, "") };
    if (ts.isJsxExpression(n)) return { kind: "jsx", name: "" };
  }
  return { kind: "", name: "" };
}

function isSkippedContext(node) {
  const p = node.parent;
  if (!p) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return true;
  if (ts.isLiteralTypeNode(p) || ts.isCaseClause(p)) return true;
  if (ts.isExpressionStatement(p)) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind)) return true;
  if (ts.isCallExpression(p)) {
    const callee = p.expression.getText();
    if (/^(require|import|console\.\w+|revalidatePath|redirect|fetch|cn|clsx|useState|getItem|setItem|localStorage\.\w+|searchParams\.get|formData\.get|z\.enum)$/.test(callee)) return true;
  }
  if (ts.isElementAccessExpression(p)) return true;
  return false;
}

function collect() {
  const exact = new Set();
  const patterns = new Set();
  for (const file of listFiles(SRC)) {
    const code = fs.readFileSync(file, "utf8");
    const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node) => {
      if (ts.isJsxText(node)) {
        const t = collapse(decode(node.getText()));
        if (t.length > 1 && hasLetter(t) && !/^[{}]/.test(t)) exact.add(t);
      } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        const t = collapse(node.text);
        if (t.length > 1 && hasLetter(t) && !looksLikeCode(t) && !looksLikeMarkup(t) && !isSkippedContext(node)) {
          const ctx = attrName(node);
          const ok =
            ctx.kind === "attr"
              ? !SKIP_ATTRS.has(ctx.name) && (UI_NAMES.has(ctx.name) || TR_CHARS.test(t))
              : (ctx.kind === "prop" && UI_NAMES.has(ctx.name)) || looksLikeText(t);
          if (ok) exact.add(t);
        }
      } else if (ts.isTemplateExpression(node)) {
        const ctx = attrName(node);
        if (!(ctx.kind === "attr" && SKIP_ATTRS.has(ctx.name)) && !isSkippedContext(node)) {
          let pat = node.head.text;
          node.templateSpans.forEach((s, i) => { pat += `{${i}}` + s.literal.text; });
          pat = collapse(pat);
          const lit = pat.replace(/\{\d+\}/g, "");
          const litS = pat.replace(/\{\d+\}/g, "§").trim();
          const tokens = litS.split(/\s+/);
          const realWord = TR_CHARS.test(lit) || /\p{L}{3,}/u.test(lit);
          const words = tokens.filter((t) => t !== "§");
          const classList =
            tokens.some(isClassLike) || (words.length > 0 && words.every((w) => CSS_WORDS.test(w)));
          const singleToken = !/\s/.test(litS);
          const pathOrKey = /^\/[a-z]|^https?:|^\.\.?\/|^\?/.test(litS);
          const technical = TECHNICAL.test(litS);
          if (realWord && !classList && !singleToken && !pathOrKey && !technical && !looksLikeMarkup(lit)) {
            if (/^\{\d+\}$/.test(pat)) { } else patterns.add(pat);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { exact: [...exact].sort(), patterns: [...patterns].sort() };
}

function loadDict() {
  if (!fs.existsSync(DICT)) return { exact: {}, patterns: {} };
  return JSON.parse(fs.readFileSync(DICT, "utf8"));
}

function saveDict(d) {
  const sort = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, "tr")));
  fs.writeFileSync(DICT, JSON.stringify({ exact: sort(d.exact), patterns: sort(d.patterns) }, null, 1) + "\n");
}

const args = process.argv.slice(2);
const found = collect();
const dict = loadDict();
const missing = [
  ...found.exact.filter((t) => !(t in dict.exact)).map((t) => ({ kind: "exact", t })),
  ...found.patterns.filter((t) => !(t in dict.patterns)).map((t) => ({ kind: "pattern", t })),
];

if (args[0] === "--merge") {
  const lines = fs.readFileSync(args[1], "utf8").split(/\r?\n/);
  const list = fs.readFileSync(MISSING, "utf8").split(/\r?\n/).filter(Boolean);
  const byNo = new Map(list.map((l) => { const [no, kind, ...rest] = l.split("\t"); return [no, { kind, t: rest.join("\t") }]; }));
  let added = 0, bad = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split("\t");
    if (cols.length >= 3 && (cols[1] === "exact" || cols[1] === "pattern")) cols.splice(1, 1);
    const no = cols[0], en = cols.slice(1).join("\t").trim();
    const item = byNo.get(no);
    if (!item || !en) { bad++; continue; }
    const want = (item.t.match(/\{\d+\}/g) || []).sort().join();
    if (want !== (en.match(/\{\d+\}/g) || []).sort().join()) { console.error(`placeholder mismatch ${no}: ${item.t} → ${en}`); bad++; continue; }
    (item.kind === "pattern" ? dict.patterns : dict.exact)[item.t] = en;
    added++;
  }
  saveDict(dict);
  console.log(`merged ${added}, skipped ${bad}`);
} else if (args[0] === "--prune") {
  const exactSet = new Set(found.exact), patternSet = new Set(found.patterns);
  let removed = 0;
  for (const k of Object.keys(dict.exact)) if (!exactSet.has(k)) { delete dict.exact[k]; removed++; }
  for (const k of Object.keys(dict.patterns)) if (!patternSet.has(k)) { delete dict.patterns[k]; removed++; }
  saveDict(dict);
  console.log(`removed ${removed} unused entries`);
} else if (args[0] === "--missing") {
  fs.writeFileSync(MISSING, missing.map((m, i) => `${i + 1}\t${m.kind}\t${m.t}`).join("\n") + "\n");
  console.log(`texts ${found.exact.length} + patterns ${found.patterns.length}; missing ${missing.length} → ${path.relative(ROOT, MISSING)}`);
} else {
  console.log(`texts ${found.exact.length} + patterns ${found.patterns.length}; missing ${missing.length}`);
}
