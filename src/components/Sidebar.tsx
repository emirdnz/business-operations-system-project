"use client";

import { useState, useDeferredValue, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Home, LogOut, Info, X } from "lucide-react";
import { roleOption } from "@/lib/constants";
import { logout } from "@/app/giris/actions";
import ChangePasswordButton from "@/components/ChangePasswordButton";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";
import { useCompanyName } from "@/components/BrandProvider";
import SidebarAccordionNav from "@/components/SidebarAccordionNav";
import { useI18n } from "@/components/I18nProvider";
import { hubName, moduleNames, roleName } from "@/lib/i18n/dictionary";
import { foldText } from "@/lib/list-search";
import {
  HOME_NAV,
  getSidebarNavGroups,
  getHubForPath,
} from "@/lib/navigation";

type SidebarUser = { fullName: string; role: string } | null;

interface SidebarProps {
  user: SidebarUser;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export default function Sidebar({ user, mobileOpen, setMobileOpen }: SidebarProps) {
  const pathname = usePathname();
  const { locale, t } = useI18n();
  const companyName = useCompanyName();
  const [query, setQuery] = useState("");
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    text: string;
    top: number;
    left: number;
  } | null>(null);

  const deferredQuery = useDeferredValue(query);

  const role = user?.role ?? "";
  const navGroups = useMemo(
    () =>
      getSidebarNavGroups(role).map(({ hub, modules }) => ({
        hub: { ...hub, shortTitle: hubName(locale, hub.id, hub.shortTitle) },
        modules: modules.map((m) => ({ ...m, ...moduleNames(locale, m.slug, m) })),
      })),
    [role, locale]
  );
  const activeHubId = pathname ? getHubForPath(pathname) : undefined;

  const allModuleLinks = useMemo(
    () => navGroups.flatMap((g) => g.modules),
    [navGroups]
  );

  if (pathname?.startsWith("/upload-model") || pathname?.startsWith("/giris") || pathname?.startsWith("/kurulum")) {
    return null;
  }

  const q = foldText(deferredQuery.trim());
  const searchResults =
    q === ""
      ? []
      : allModuleLinks.filter(
        (m) =>
          foldText(m.menuTitle).includes(q) ||
          foldText(m.title).includes(q) ||
          foldText(m.description).includes(q) ||
          foldText(m.tooltip).includes(q)
      );

  const handleMouseEnter = (e: React.MouseEvent, text: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredTooltip({
      text,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };

  const handleMouseLeave = () => setHoveredTooltip(null);

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-zinc-950/50 dark:bg-zinc-950/60 md:hidden"
          aria-label={t("sidebar.closeMenu")}
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[272px] shrink-0 flex-col border-r border-[var(--color-sidebar-border)] bg-[var(--color-sidebar)] text-[var(--color-text)] transition-transform duration-300 md:static md:z-auto md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="absolute right-3 top-4 rounded-lg p-1 text-zinc-400 hover:bg-[var(--color-inset)] hover:text-[var(--color-heading)] dark:hover:bg-white/5 dark:hover:text-zinc-100 md:hidden"
          aria-label={t("sidebar.close")}
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-sidebar-border)] px-4 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <BrandLogo type="icon" height={32} width={32} />
            <div className="min-w-0 leading-tight">
              {companyName ? (
                <p
                  data-no-translate
                  title={companyName}
                  className="line-clamp-2 break-words text-sm font-bold text-zinc-800 dark:text-zinc-100"
                >
                  {companyName}
                </p>
              ) : null}
              <p className={companyName ? "text-[10px] font-semibold uppercase tracking-wide text-zinc-500" : "text-sm font-bold text-zinc-800 dark:text-zinc-100"}>
                {t("app.subtitle")}
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="border-b border-[var(--color-sidebar-border)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("sidebar.searchPlaceholder")}
              className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-input)] py-2 pl-9 pr-3 text-xs text-zinc-800 dark:text-zinc-200 outline-none transition placeholder:text-zinc-400 focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/10"
            />
          </div>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 py-3">
          {q === "" ? (
            <>
              <div
                className={`group mb-2 flex items-center rounded-lg transition-all ${pathname === "/"
                    ? "bg-blue-50 border-r-2 border-blue-500 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-500"
                    : "border-r-2 border-transparent bg-[var(--color-panel)] text-[var(--color-heading)] hover:bg-[var(--color-inset)] dark:bg-zinc-950/60 dark:hover:bg-zinc-900"
                  }`}
              >
                <Link
                  href={HOME_NAV.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 text-[13px] font-semibold"
                >
                  <Home className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t("sidebar.home")}</span>
                </Link>
                <div className="flex w-9 shrink-0 items-center justify-center">
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseEnter={(e) => handleMouseEnter(e, HOME_NAV.tooltip)}
                    onMouseLeave={handleMouseLeave}
                    onClick={(e) => e.preventDefault()}
                    className={`flex h-6 w-6 items-center justify-center rounded-md opacity-0 transition-all group-hover:opacity-100 ${pathname === "/"
                        ? "text-white/60 hover:bg-white/20 hover:text-white"
                        : "text-slate-400 hover:bg-[var(--color-inset)] hover:text-[var(--color-heading)] dark:text-zinc-500 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                      }`}
                    aria-label={t("sidebar.homeInfo")}
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                {t("sidebar.modules")}
              </p>

              {navGroups.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-zinc-400">
                  {t("sidebar.noMenuForRole")}
                </p>
              ) : (
                <SidebarAccordionNav
                  groups={navGroups}
                  activeHubId={activeHubId}
                  onNavigate={() => setMobileOpen(false)}
                  onTooltipEnter={handleMouseEnter}
                  onTooltipLeave={handleMouseLeave}
                />
              )}
            </>
          ) : (
            <>
              <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                {t("sidebar.search")}: &quot;{deferredQuery.trim()}&quot;
              </p>
              {searchResults.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-zinc-400">
                  {t("sidebar.notFound")}
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {searchResults.map((m) => {
                    const active =
                      pathname === m.path || (pathname?.startsWith(`${m.path}/`) ?? false);
                    return (
                      <li key={m.slug}>
                        <div
                          className={`group flex items-center rounded-lg ${active
                              ? "bg-sky-50 dark:bg-sky-950/40"
                              : "bg-[var(--color-panel)] hover:bg-[var(--color-inset)] dark:bg-zinc-950/50 dark:hover:bg-zinc-900/60"
                            }`}
                        >
                          <Link
                            href={m.path}
                            onClick={() => setMobileOpen(false)}
                            className={`min-w-0 flex-1 py-2 pl-3 text-[13px] font-medium ${active
                                ? "text-sky-800 dark:text-sky-200"
                                : "text-slate-700 dark:text-zinc-300"
                              }`}
                          >
                            <span className="block truncate">{m.menuTitle}</span>
                            <span className="mt-0.5 block truncate text-[10px] font-normal text-slate-500 dark:text-zinc-500">
                              {m.title}
                            </span>
                          </Link>
                          <div className="flex w-9 shrink-0 items-center justify-center">
                            <button
                              type="button"
                              tabIndex={-1}
                              onMouseEnter={(e) => handleMouseEnter(e, m.tooltip)}
                              onMouseLeave={handleMouseLeave}
                              onClick={(e) => e.preventDefault()}
                              className={`flex h-6 w-6 items-center justify-center rounded-md opacity-0 transition-all group-hover:opacity-100 ${active
                                  ? "text-sky-600/60 hover:bg-sky-100 hover:text-sky-700 dark:text-sky-400/60 dark:hover:bg-sky-900/50 dark:hover:text-sky-300"
                                  : "text-slate-400 hover:bg-[var(--color-inset)] hover:text-[var(--color-heading)] dark:text-zinc-500 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                                }`}
                              aria-label={t("sidebar.moduleInfo")}
                            >
                              <Info className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </nav>

        <div className="border-t border-[var(--color-sidebar-border)] p-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-inset)] px-2 py-2 dark:border-white/5 dark:bg-white/5">
            {user ? (
              <>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-border-subtle)] text-xs font-bold text-[var(--color-heading)] dark:bg-white/10 dark:text-zinc-200">
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {user.fullName}
                  </p>
                  <p className="truncate text-[10px] font-medium text-zinc-500">
                    {roleName(locale, user.role, roleOption(user.role).label)}
                  </p>
                </div>
              </>
            ) : (
              <span className="flex-1 truncate text-xs text-zinc-500">{t("sidebar.noSession")}</span>
            )}
            {user && <ChangePasswordButton title={t("sidebar.changePassword")} />}
            <form action={logout}>
              <button
                type="submit"
                title={t("sidebar.logout")}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-[var(--color-inset)] hover:text-[var(--color-heading)] dark:hover:bg-white/5"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {hoveredTooltip && (
        <div
          className="portal-tooltip pointer-events-none fixed z-[9999] max-w-[220px]"
          style={{
            top: `${hoveredTooltip.top}px`,
            left: `${hoveredTooltip.left}px`,
            transform: "translateY(-50%)",
          }}
        >
          {hoveredTooltip.text}
        </div>
      )}
    </>
  );
}
