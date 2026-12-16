export type DraftBase = { id: string; savedAt: string };

export function newDraftId() {
  return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function fmtDraftTime(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export type DraftStore<T extends DraftBase> = ReturnType<typeof createDraftStore<T>>;

export function createDraftStore<T extends DraftBase>(opts: {
  key: string;
  event: string;
  isUsable: (d: T) => boolean;
}) {
  const { key, event, isUsable } = opts;
  type DraftMap = Record<string, T>;

  function readMap(): DraftMap {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return {};
      const map = JSON.parse(raw) as DraftMap;
      return map && typeof map === "object" ? map : {};
    } catch {
      return {};
    }
  }

  function notifyChange() {
    try {
      window.dispatchEvent(new Event(event));
    } catch {
    }
  }

  return {
    snapshot(): string {
      try {
        return window.localStorage.getItem(key) ?? "";
      } catch {
        return "";
      }
    },

    parse(snapshot: string): T[] {
      if (!snapshot) return [];
      try {
        const map = JSON.parse(snapshot) as DraftMap;
        return Object.values(map)
          .filter((d) => d && isUsable(d))
          .sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
      } catch {
        return [];
      }
    },

    subscribe(onChange: () => void) {
      window.addEventListener(event, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(event, onChange);
        window.removeEventListener("storage", onChange);
      };
    },

    read(id: string): T | null {
      const d = readMap()[id];
      return d && isUsable(d) ? d : null;
    },

    remove(id: string) {
      try {
        const map = readMap();
        if (!(id in map)) return;
        delete map[id];
        window.localStorage.setItem(key, JSON.stringify(map));
        notifyChange();
      } catch {
      }
    },

    write(d: T): "ok" | "fail" {
      try {
        window.localStorage.setItem(key, JSON.stringify({ ...readMap(), [d.id]: d }));
        notifyChange();
        return "ok";
      } catch {
        return "fail";
      }
    },
  };
}
