type Line = { id: string; lineNo: number | null; productCode: string | null; description: string };

const keyOf = (l: Line) => `${(l.productCode ?? "").trim()}\u0000${l.description.trim()}`;

export function matchOrderToQuoteItems(orderItems: Line[], quoteItems: Line[]): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<string>();

  for (const o of orderItems) {
    const q = quoteItems.find((x) => !used.has(x.id) && keyOf(x) === keyOf(o) && x.lineNo != null && x.lineNo === o.lineNo);
    if (q) {
      used.add(q.id);
      out.set(o.id, q.id);
    }
  }
  for (const o of orderItems) {
    if (out.has(o.id)) continue;
    const q = quoteItems.find((x) => !used.has(x.id) && keyOf(x) === keyOf(o));
    if (q) {
      used.add(q.id);
      out.set(o.id, q.id);
    }
  }
  return out;
}
