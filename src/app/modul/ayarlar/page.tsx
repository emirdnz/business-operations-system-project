import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { getCompanySettings } from "@/lib/settings-service";
import SettingsForm from "./SettingsForm";
import BankAccountsManager from "./BankAccountsManager";
import LanguageSwitcher from "./LanguageSwitcher";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { session } = await requirePageAccess(["ADMIN"]);
  const { isDemo } = demoFilter(session);
  const { t } = await getT();
  const [settings, bankAccounts] = await Promise.all([
    getCompanySettings(isDemo),
    prisma.companyBankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        bankName: true,
        branchName: true,
        accountName: true,
        iban: true,
        currency: true,
        isDefault: true,
        sortOrder: true,
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-sky-600 print:hidden"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("settings.back")}
      </Link>

      <header className="mb-8 flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 text-zinc-100 shadow-sm dark:shadow-none">
          <Settings className="h-7 w-7" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-neutral-900 dark:text-slate-400">
              {t("settings.module")}
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
              {t("settings.badge")}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {t("settings.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("settings.subtitle")}
          </p>
        </div>
      </header>

      <LanguageSwitcher />
      <SettingsForm initialSettings={settings} />
      <BankAccountsManager initialAccounts={bankAccounts} />

      <section className="mt-10 erp-card rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">{t("settings.productionTitle")}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("settings.productionText")}
        </p>
        <Link
          href="/modul/ayarlar/fabrika-takvimi"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          {t("settings.productionLink")}
        </Link>
      </section>
    </div>
  );
}
