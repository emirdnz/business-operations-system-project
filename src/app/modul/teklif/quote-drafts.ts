import type { Row } from "@/app/modul/teklif/components/types";
import type { QuoteExpenses } from "@/app/modul/teklif/components/CostPanel";
import type { DealContactValue } from "@/components/DealContactsPicker";
import { newDraftId } from "@/lib/form-drafts";

export { newDraftId, fmtDraftTime } from "@/lib/form-drafts";

const DRAFTS_KEY = "erp:teklif-taslaklari:v2";
const LEGACY_KEY = "erp:teklif-taslak:v1";
const CHANGE_EVENT = "erp:teklif-taslak";

export type QuoteDraft = {
  id: string;
  savedAt: string;
  createdAt?: string;
  createdByName?: string | null;
  partyKey: string;
  partyName?: string;
  partyType?: "MUSTERI" | "TEDARIKCI";
  dealContacts: DealContactValue[];
  currency: string;
  taxRate: number;
  paymentTermDays: number;
  source: string;
  sourceProofText: string;
  officialDocumentExpected: boolean;
  priority: string;
  validUntil: string;
  leadTimeDays: number;
  notes: string;
  noteTags?: string[];
  expenses: QuoteExpenses;
  rows: Row[];
  expandedRows: number[];
  drawingsDropped?: boolean;
};

type DraftMap = Record<string, QuoteDraft>;

function notifyChange() {
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
  }
}

function migrateLegacy() {
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return;
    const old = JSON.parse(raw) as Omit<QuoteDraft, "id">;
    if (old && Array.isArray(old.rows) && old.rows.length > 0) {
      const map = readMap();
      const id = newDraftId();
      map[id] = { ...old, id };
      window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(map));
    }
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
  }
}

function readMap(): DraftMap {
  try {
    const raw = window.localStorage.getItem(DRAFTS_KEY);
    if (!raw) return {};
    const map = JSON.parse(raw) as DraftMap;
    return map && typeof map === "object" ? map : {};
  } catch {
    return {};
  }
}

export function draftsSnapshot(): string {
  try {
    migrateLegacy();
    return window.localStorage.getItem(DRAFTS_KEY) ?? "";
  } catch {
    return "";
  }
}

export function parseDrafts(snapshot: string): QuoteDraft[] {
  if (!snapshot) return [];
  try {
    const map = JSON.parse(snapshot) as DraftMap;
    return Object.values(map)
      .filter((d) => d && Array.isArray(d.rows) && d.rows.length > 0)
      .sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
  } catch {
    return [];
  }
}

export function subscribeDrafts(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function readDraft(id: string): QuoteDraft | null {
  migrateLegacy();
  const d = readMap()[id];
  return d && Array.isArray(d.rows) && d.rows.length > 0 ? d : null;
}

export function deleteDraft(id: string) {
  try {
    const map = readMap();
    if (!(id in map)) return;
    delete map[id];
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(map));
    notifyChange();
  } catch {
  }
}

export function writeDraft(d: QuoteDraft): "ok" | "noDrawings" | "fail" {
  const map = readMap();
  try {
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify({ ...map, [d.id]: d }));
    notifyChange();
    return "ok";
  } catch {
    try {
      const slim: QuoteDraft = {
        ...d,
        drawingsDropped: true,
        rows: d.rows.map((r) => ({ ...r, technicalDrawing: null })),
      };
      window.localStorage.setItem(DRAFTS_KEY, JSON.stringify({ ...map, [d.id]: slim }));
      notifyChange();
      return "noDrawings";
    } catch {
      return "fail";
    }
  }
}
