"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import ZeynepWidget from "@/components/ZeynepWidget";
import SessionGuard from "@/components/SessionGuard";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { ConfirmProvider } from "@/components/ConfirmProvider";
import Toaster from "@/components/Toaster";
import CapsLockIndicator from "@/components/CapsLockIndicator";
import NumberFieldFix from "@/components/NumberFieldFix";
import {
  ReadOnlyProvider,
  ReadOnlyDomShield,
  ReadOnlyBanner,
} from "@/components/ReadOnly";
import { I18nProvider, useI18n } from "@/components/I18nProvider";
import DomTranslator from "@/components/DomTranslator";
import { translate, type Locale } from "@/lib/i18n/dictionary";
import { BrandProvider } from "@/components/BrandProvider";

type AppShellProps = {
  user: { fullName: string; role: string } | null;
  locale: Locale;
  companyName?: string;
  children: React.ReactNode;
};

export default function AppShell({ locale, companyName = "", ...props }: AppShellProps) {
  return (
    <I18nProvider locale={locale}>
      <BrandProvider companyName={companyName}>
        <DomTranslator />
        <AppShellInner companyName={companyName} {...props} />
      </BrandProvider>
    </I18nProvider>
  );
}

function AppShellInner({ user, companyName, children }: Omit<AppShellProps, "locale">) {
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isAuthPage = pathname?.startsWith("/giris") || pathname?.startsWith("/kurulum") || pathname?.startsWith("/upload-model");

  if (pathname?.endsWith("/yazdir")) {
    return <div className="min-h-screen bg-white text-slate-900">{children}</div>;
  }

  if (isAuthPage) {
    return (
      <ThemeProvider>
        <ToastProvider>
          <ConfirmProvider>
            <div className="flex h-screen bg-[var(--color-app)] transition-colors duration-300">
              <main className="flex-1 overflow-y-auto bg-[var(--color-app)] transition-colors duration-300">
                {children}
              </main>
            </div>
            <Toaster />
            <CapsLockIndicator />
            <NumberFieldFix />
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <ReadOnlyProvider role={user?.role}>
            <ReadOnlyDomShield />
            <div className="flex h-screen bg-[var(--color-app)] transition-colors duration-300">
              <Sidebar user={user} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

              <div className="flex flex-1 flex-col overflow-hidden">
                <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-8 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-panel)] transition-colors duration-300">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileOpen(true)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 shadow-sm md:hidden hover:bg-slate-100 dark:border-[var(--color-panel-border)] dark:bg-[var(--color-input)] dark:text-slate-300 dark:hover:bg-[var(--color-active)] transition"
                      aria-label={t("shell.openMenu")}
                    >
                      <Menu className="h-5 w-5" />
                    </button>
                    {companyName && (
                      <span
                        data-no-translate
                        className="text-xs font-semibold text-slate-400 dark:text-[var(--color-text-muted)] tracking-wider uppercase hidden md:inline truncate max-w-[60vw]"
                      >
                        {companyName}
                      </span>
                    )}
                  </div>
                </header>

                <main
                  data-app-main
                  className="flex-1 overflow-y-auto bg-[var(--color-app)] px-4 py-4 md:px-8 md:py-8 transition-colors duration-300"
                >
                  <div className="mx-auto max-w-screen-2xl">
                    <div className="hidden print:flex items-center gap-4 border-b-2 border-slate-800 pb-4 mb-6">
                      <img
                        src="/api/settings/logo"
                        alt="Logo"
                        className="h-12 w-auto object-contain"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                      <div className="flex flex-col">
                        <h1 data-no-translate className="text-2xl font-black tracking-wider text-slate-900">
                          {companyName}
                        </h1>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                          {translate("tr", "app.subtitle")}
                        </p>
                      </div>
                    </div>
                    <ReadOnlyBanner />
                    {children}
                  </div>
                </main>
              </div>
            </div>
            {user && <ZeynepWidget />}
            {user && <SessionGuard />}
            <Toaster />
            <CapsLockIndicator />
            <NumberFieldFix />
          </ReadOnlyProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
