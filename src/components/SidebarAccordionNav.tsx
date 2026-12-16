"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Info } from "lucide-react";
import type { HubConfig, HubModuleLink } from "@/lib/navigation";
import { useI18n } from "@/components/I18nProvider";

interface SidebarAccordionNavProps {
  groups: { hub: HubConfig; modules: HubModuleLink[] }[];
  activeHubId?: string;
  onNavigate?: () => void;
  onTooltipEnter: (e: React.MouseEvent, text: string) => void;
  onTooltipLeave: () => void;
}

function isModuleActive(pathname: string | null, path: string): boolean {
  if (!pathname) return false;
  return pathname === path || pathname.startsWith(`${path}/`);
}

function InfoTip({
  text,
  active,
  onEnter,
  onLeave,
}: {
  text: string;
  active?: boolean;
  onEnter: (e: React.MouseEvent, text: string) => void;
  onLeave: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex w-9 shrink-0 items-center justify-center">
      <button
        type="button"
        tabIndex={-1}
        onMouseEnter={(e) => {
          e.stopPropagation();
          onEnter(e, text);
        }}
        onMouseLeave={onLeave}
        onClick={(e) => e.preventDefault()}
        className={`flex h-6 w-6 items-center justify-center rounded-md opacity-0 transition-all group-hover:opacity-100 ${active
            ? "text-sky-600/60 hover:bg-sky-100 hover:text-sky-700 dark:text-sky-400/60 dark:hover:bg-sky-900/50 dark:hover:text-sky-300"
            : "text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          }`}
        aria-label={t("sidebar.moduleInfo")}
      >
        <Info className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export default function SidebarAccordionNav({
  groups,
  activeHubId,
  onNavigate,
  onTooltipEnter,
  onTooltipLeave,
}: SidebarAccordionNavProps) {
  const pathname = usePathname();

  const [openHubs, setOpenHubs] = useState<Set<string>>(() =>
    activeHubId ? new Set([activeHubId]) : new Set()
  );

  useEffect(() => {
    if (activeHubId) {
      setOpenHubs((prev) => {
        if (prev.has(activeHubId)) return prev;
        const next = new Set(prev);
        next.add(activeHubId);
        return next;
      });
    }
  }, [activeHubId]);

  const toggle = (hubId: string) => {
    setOpenHubs((prev) => {
      const next = new Set(prev);
      if (next.has(hubId)) next.delete(hubId);
      else next.add(hubId);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-1">
      {groups.map(({ hub, modules }) => {
        const open = openHubs.has(hub.id);
        const hubActive = activeHubId === hub.id;
        const Icon = hub.icon;

        return (
          <div
            key={hub.id}
            className={`overflow-hidden rounded-lg transition-colors ${hubActive
                ? "bg-white ring-1 ring-blue-200/80 dark:bg-blue-950/20 dark:ring-blue-500/20"
                : "bg-white/50 dark:bg-zinc-950/30"
              }`}
          >
            <div className="group flex items-center">
              <button
                type="button"
                onClick={() => toggle(hub.id)}
                aria-expanded={open}
                className={`flex min-w-0 flex-1 items-center gap-2 py-2 pl-2.5 text-left transition-colors ${hubActive
                    ? "text-slate-900 dark:text-zinc-100"
                    : "text-slate-700 hover:bg-slate-50/80 dark:text-zinc-300 dark:hover:bg-white/[0.03]"
                  }`}
              >
                <span
                  className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md ${hubActive
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                      : "bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-zinc-400"
                    }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-none">
                  {hub.shortTitle}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[10px] tabular-nums text-slate-400 dark:text-zinc-500">
                    {modules.length}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""
                      }`}
                  />
                </div>
              </button>
              <InfoTip
                text={hub.description}
                onEnter={onTooltipEnter}
                onLeave={onTooltipLeave}
              />
            </div>

            <div
              className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                }`}
            >
              <div className="overflow-hidden">
                <ul className="space-y-px px-1.5 pb-1.5 pt-0.5">
                  {(() => {
                    const activePaths = modules
                      .map((m) => m.path)
                      .filter((p) => pathname === p || pathname?.startsWith(`${p}/`));
                    const longestActivePath = activePaths.sort((a, b) => b.length - a.length)[0];

                    return modules.map((mod) => {
                      const active = mod.path === longestActivePath;
                      return (
                        <li key={mod.path}>
                          <div
                            className={`group flex items-center rounded-md transition-colors ${active
                                ? "bg-blue-50 dark:bg-blue-900/30"
                                : "hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                              }`}
                          >
                            <Link
                              href={mod.path}
                              onClick={onNavigate}
                              className={`flex min-w-0 flex-1 items-center py-1.5 pl-8 pr-3 text-[12px] font-medium leading-tight transition-colors ${active
                                  ? "border-r-2 border-blue-500 text-blue-800 dark:text-blue-400 dark:border-blue-500"
                                  : "border-r-2 border-transparent text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                                }`}
                            >
                              <span className="truncate">{mod.menuTitle}</span>
                            </Link>
                            <InfoTip
                              text={mod.tooltip}
                              active={active}
                              onEnter={onTooltipEnter}
                              onLeave={onTooltipLeave}
                            />
                          </div>
                        </li>
                      );
                    });
                  })()}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
