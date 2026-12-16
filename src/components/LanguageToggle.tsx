"use client";

import { useState } from "react";
import { LOCALE_COOKIE, LOCALE_NAMES, type Locale } from "@/lib/i18n/dictionary";
import { useI18n } from "@/components/I18nProvider";

const OPTIONS: Locale[] = ["tr", "en"];
const ONE_YEAR = 60 * 60 * 24 * 365;

function saveLocaleCookie(next: Locale) {
  document.cookie = [`${LOCALE_COOKIE}=${next}`, "path=/", `max-age=${ONE_YEAR}`, "samesite=lax"].join("; ");
}

export default function LanguageToggle() {
  const { locale, t } = useI18n();
  const [pending, setPending] = useState(false);

  const choose = (next: Locale) => {
    if (next === locale || pending) return;
    setPending(true);
    saveLocaleCookie(next);
    window.location.reload();
  };

  return (
    <div
      data-readonly-safe
      role="group"
      aria-label={t("language.title")}
      className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-[var(--color-panel-border)]"
    >
      {OPTIONS.map((option) => {
        const active = option === locale;
        return (
          <button
            key={option}
            type="button"
            disabled={pending}
            aria-pressed={active}
            title={LOCALE_NAMES[option]}
            onClick={() => choose(option)}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
              active
                ? "bg-sky-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
            }`}
          >
            {LOCALE_NAMES[option]}
          </button>
        );
      })}
    </div>
  );
}
