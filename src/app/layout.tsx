import type { Metadata } from "next";
import { cache } from "react";
import { Geist } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";
import { demoFilter } from "@/lib/demo-scope";
import { getCompanySettings } from "@/lib/settings-service";
import { companyNameOf } from "@/lib/company-brand";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const sessionOnce = cache(getSession);

async function currentCompanyName(): Promise<string> {
  const user = await sessionOnce();
  return companyNameOf(await getCompanySettings(demoFilter(user).isDemo));
}

export async function generateMetadata(): Promise<Metadata> {
  const name = await currentCompanyName();
  const base = name ? `${name} — İş Yönetim Sistemi` : "İş Yönetim Sistemi";
  return {
    title: { default: base, template: name ? `%s | ${name}` : "%s" },
    description: base,
    icons: {
      icon: '/icon.png',
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [user, locale, companyName] = await Promise.all([sessionOnce(), getLocale(), currentCompanyName()]);
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} h-full antialiased`}
      {...(locale === "en" ? { "data-i18n-pending": "" } : {})}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <AppShell
          user={user ? { fullName: user.fullName, role: user.role } : null}
          locale={locale}
          companyName={companyName}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
