export type QtyChange = { description: string; oldQty: number; newQty: number };

export type OrderRevisionInfo = {
  date: Date;
  userName?: string;
  qtyChanges: QtyChange[];
  summary: string;
};

function formatQty(n: number): string {
  return n.toLocaleString("tr-TR");
}

export function summarizeQtyChanges(changes: QtyChange[]): string {
  if (changes.length === 0) return "";
  if (changes.length === 1) {
    return `miktar ${formatQty(changes[0].oldQty)} → ${formatQty(changes[0].newQty)}`;
  }
  return changes
    .map((c) => `${c.description}: ${formatQty(c.oldQty)} → ${formatQty(c.newQty)}`)
    .join(" · ");
}

export type RevisionStage = "PLANLAMA" | "URETIM" | "KALITE" | "TESLIMAT";

export const REVISION_STAGE_LABEL: Record<RevisionStage, string> = {
  PLANLAMA: "üretim başlamadan önce",
  URETIM: "üretim başladıktan sonra",
  KALITE: "kalite kontrolünden sonra",
  TESLIMAT: "teslimat yapıldıktan sonra",
};

export function resolveRevisionStage(
  revisionDate: Date,
  docs: {
    workOrderDates?: (Date | string)[];
    qualityCheckDates?: (Date | string)[];
    deliveryDates?: (Date | string)[];
  },
): RevisionStage {
  const before = (dates?: (Date | string)[]) =>
    Array.isArray(dates) &&
    dates.some((d) => {
      const t = new Date(d).getTime();
      return !Number.isNaN(t) && t < revisionDate.getTime();
    });

  if (before(docs.deliveryDates)) return "TESLIMAT";
  if (before(docs.qualityCheckDates)) return "KALITE";
  if (before(docs.workOrderDates)) return "URETIM";
  return "PLANLAMA";
}

export function resolveLatestQtyRevision(
  historyJson: unknown,
  since?: Date | string | null,
): OrderRevisionInfo | null {
  if (!Array.isArray(historyJson)) return null;
  const sinceTime = since ? new Date(since).getTime() : null;

  for (let i = historyJson.length - 1; i >= 0; i--) {
    const entry = historyJson[i] as {
      type?: string;
      qtyChanges?: QtyChange[];
      date?: string;
      userName?: string;
    };
    if (entry?.type !== "REVIZE") continue;
    const qtyChanges = Array.isArray(entry.qtyChanges) ? entry.qtyChanges : [];
    if (qtyChanges.length === 0) continue;
    const date = entry.date ? new Date(entry.date) : null;
    if (!date || Number.isNaN(date.getTime())) continue;
    if (sinceTime != null && date.getTime() <= sinceTime) return null;

    return {
      date,
      userName: entry.userName,
      qtyChanges,
      summary: summarizeQtyChanges(qtyChanges),
    };
  }
  return null;
}
