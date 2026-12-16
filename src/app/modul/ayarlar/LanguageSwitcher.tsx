"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import LanguageToggle from "@/components/LanguageToggle";

export default function LanguageSwitcher() {
  const { t } = useI18n();

  return (
    <section className="mb-10 erp-card rounded-2xl p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-800 dark:text-zinc-100">
        <Languages className="h-5 w-5" />
        {t("language.title")}
      </h2>
      <p className="mt-1 text-sm text-slate-500">{t("language.text")}</p>
      <div className="mt-4">
        <LanguageToggle />
      </div>
    </section>
  );
}
