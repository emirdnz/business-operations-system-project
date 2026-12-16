"use client";

import { createContext, useContext, useMemo } from "react";
import { DEFAULT_LOCALE, translate, type Locale, type MessageKey } from "@/lib/i18n/dictionary";

type I18nValue = { locale: Locale; t: (key: MessageKey) => string };

const I18nContext = createContext<I18nValue>({
  locale: DEFAULT_LOCALE,
  t: (key) => translate(DEFAULT_LOCALE, key),
});

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo<I18nValue>(() => ({ locale, t: (key) => translate(locale, key) }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
