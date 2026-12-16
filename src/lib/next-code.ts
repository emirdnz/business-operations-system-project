type FindFirst = (args: {
  where?: Record<string, unknown>;
  orderBy?: Record<string, unknown>;
  select?: Record<string, boolean>;
}) => Promise<Record<string, unknown> | null>;

type FindMany = (args: {
  where?: Record<string, unknown>;
  select?: Record<string, boolean>;
}) => Promise<Record<string, unknown>[]>;

export function codeNumber(code: unknown): number {
  if (typeof code !== "string") return 0;
  const m = code.match(/(\d+)\s*$/);
  if (!m) return 0;
  const n = parseInt(m[1], 10);
  return Number.isNaN(n) ? 0 : n;
}

export async function nextPrefixedCode(
  delegate: { findFirst: FindFirst; findMany: FindMany },
  prefix: string,
  options: {
    field?: string;
    where?: Record<string, unknown>;
    pad?: number;
  } = {},
): Promise<string> {
  const field = options.field ?? "code";
  const pad = options.pad ?? 3;
  const base = { ...options.where, [field]: { startsWith: prefix } };

  const [active, deleted] = await Promise.all([
    delegate.findMany({ where: base, select: { [field]: true } }),
    delegate.findMany({ where: { ...base, deletedAt: { not: null } }, select: { [field]: true } }),
  ]);

  let max = 0;
  for (const r of [...active, ...deleted]) max = Math.max(max, codeNumber(r[field]));
  return `${prefix}${String(max + 1).padStart(pad, "0")}`;
}
