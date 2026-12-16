"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { isModuleReadOnly, isReadOnlyRole } from "@/lib/role-flags";
import { getModuleSlugFromPath } from "@/lib/navigation";
import { sourceText } from "@/lib/i18n/dom-original";

const ReadOnlyContext = createContext(false);
const ReadOnlyKindContext = createContext<"none" | "global" | "module">("none");

export function ReadOnlyProvider({
  role,
  children,
}: {
  role?: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const moduleSlug = getModuleSlugFromPath(pathname);
  const readOnly = isModuleReadOnly(role, moduleSlug);
  const kind: "none" | "global" | "module" = !readOnly
    ? "none"
    : isReadOnlyRole(role)
      ? "global"
      : "module";

  const value = useMemo(() => readOnly, [readOnly]);
  const kindValue = useMemo(() => kind, [kind]);

  return (
    <ReadOnlyContext.Provider value={value}>
      <ReadOnlyKindContext.Provider value={kindValue}>{children}</ReadOnlyKindContext.Provider>
    </ReadOnlyContext.Provider>
  );
}

export function useReadOnly(): boolean {
  return useContext(ReadOnlyContext);
}

export function WriteOnly({ children }: { children: ReactNode }) {
  const readOnly = useReadOnly();
  if (readOnly) return null;
  return <>{children}</>;
}

const MUTATE_TEXT =
  /(?<![\p{L}\p{N}])(yeni|ekle|sil|düzenle|duzenle|kaydet|onayla|iptal|güncelle|guncelle|içe aktar|ice aktar|aktar|oluştur|olustur|sevk et|tahsil|öde|ode|bağla|bagla|kaldır|kaldir)(?![\p{L}\p{N}])/u;
const READ_LINK_TEXT = /(?<![\p{L}\p{N}])(rapor|filtre|ara|görüntüle|goruntule|detay)/u;

const lowerTr = (s: string) => s.trim().toLocaleLowerCase("tr");

function looksLikeMutateControl(el: HTMLElement): boolean {
  if (el.closest("[data-readonly-safe]")) return false;
  if (el.getAttribute("data-mutate") === "true") return true;
  if (el.getAttribute("data-write") === "true") return true;

  const tag = el.tagName;
  if (tag === "BUTTON" || (tag === "INPUT" && (el as HTMLInputElement).type === "submit")) {
    const t = lowerTr(sourceText(el) || (el as HTMLInputElement).value || "");
    if (MUTATE_TEXT.test(t)) return true;
  }

  if (tag === "A") {
    const href = (el as HTMLAnchorElement).getAttribute("href") || "";
    if (/\/(yeni|new|edit|duzenle|sil)(\/|$|\?)/i.test(href)) return true;
    const t = lowerTr(sourceText(el));
    if (MUTATE_TEXT.test(t) && !READ_LINK_TEXT.test(t)) {
      return true;
    }
  }

  return false;
}

function formLooksWritable(form: HTMLFormElement): boolean {
  if (form.hasAttribute("data-readonly-safe")) return false;
  if (form.getAttribute("data-mutate") === "true") return true;
  const submits = form.querySelectorAll<HTMLElement>(
    'button[type="submit"], input[type="submit"], button:not([type])',
  );
  for (const btn of submits) {
    if (looksLikeMutateControl(btn)) return true;
  }
  return false;
}

export function ReadOnlyDomShield() {
  const readOnly = useReadOnly();
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (readOnly) root.setAttribute("data-role-readonly", "true");
    else root.removeAttribute("data-role-readonly");

    if (!readOnly) return;

    const main = document.querySelector<HTMLElement>("[data-app-main]");
    if (!main) return;

    const applied: Array<() => void> = [];

    const hide = (el: HTMLElement) => {
      if (el.hasAttribute("data-ro-hidden")) return;
      el.setAttribute("data-ro-hidden", "1");
      el.setAttribute("hidden", "");
      el.setAttribute("aria-hidden", "true");
      const prevDisplay = el.style.display;
      el.style.display = "none";
      applied.push(() => {
        if (el.getAttribute("data-ro-hidden") === "1") {
          el.removeAttribute("data-ro-hidden");
          el.removeAttribute("hidden");
          el.removeAttribute("aria-hidden");
          el.style.display = prevDisplay;
        }
      });
    };

    const disableField = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
      if (el.getAttribute("data-ro-disabled") === "1") return;
      const wasDisabled = el.disabled;
      el.disabled = true;
      if ("readOnly" in el && el.tagName !== "SELECT") {
        (el as HTMLInputElement | HTMLTextAreaElement).readOnly = true;
      }
      el.setAttribute("data-ro-disabled", "1");
      applied.push(() => {
        if (el.getAttribute("data-ro-disabled") === "1") {
          el.disabled = wasDisabled;
          if ("readOnly" in el && el.tagName !== "SELECT") {
            (el as HTMLInputElement | HTMLTextAreaElement).readOnly = false;
          }
          el.removeAttribute("data-ro-disabled");
        }
      });
    };

    const shield = () => {
      while (applied.length) applied.pop()?.();

      main.querySelectorAll<HTMLFormElement>("form").forEach((form) => {
        if (!formLooksWritable(form)) return;
        form.setAttribute("data-ro-locked", "1");
        form.setAttribute("inert", "");
        applied.push(() => {
          form.removeAttribute("data-ro-locked");
          form.removeAttribute("inert");
        });
        form.querySelectorAll<HTMLElement>("input, select, textarea, button").forEach((el) => {
          if (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") {
            const input = el as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
            if (input.type === "hidden") return;
            disableField(input);
          } else if (looksLikeMutateControl(el) || (el as HTMLButtonElement).type === "submit") {
            hide(el);
          }
        });
      });

      main.querySelectorAll<HTMLElement>("a, button").forEach((el) => {
        if (el.closest("[data-ro-locked]")) return;
        if (looksLikeMutateControl(el)) hide(el);
      });
    };

    shield();
    const mo = new MutationObserver(() => shield());
    mo.observe(main, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      while (applied.length) applied.pop()?.();
      root.removeAttribute("data-role-readonly");
    };
  }, [readOnly, pathname]);

  return null;
}

export function ReadOnlyBanner() {
  const readOnly = useReadOnly();
  const kind = useContext(ReadOnlyKindContext);
  if (!readOnly) return null;
  return (
    <div
      role="status"
      className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
    >
      {kind === "global"
        ? "Salt okunur mod: Tüm modülleri görüntüleyebilirsiniz; ekleme, düzenleme veya silme yapılamaz."
        : "Bu modül rolünüz için salt okunur: kayıt ekleme / düzenleme / silme kapalı."}
    </div>
  );
}
