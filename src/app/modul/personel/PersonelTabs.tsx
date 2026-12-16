import Link from "next/link";
import { canAccessNavModule } from "@/lib/navigation";

const TABS = [
  { id: "calisanlar", label: "Çalışanlar", href: "/modul/personel", slug: "personel" },
  { id: "puantaj", label: "Puantaj & vardiya", href: "/modul/personel/puantaj", slug: "personel-puantaj" },
  { id: "bordro", label: "Bordro & avans", href: "/modul/maas-avans", slug: "maas-avans" },
] as const;

export type PersonelTabId = (typeof TABS)[number]["id"];

export default function PersonelTabs({ active, role }: { active: PersonelTabId; role: string }) {
  return (
    <nav className="mb-6 flex flex-wrap gap-1 border-b border-[var(--color-panel-border)]" aria-label="İnsan kaynakları">
      {TABS.filter((t) => t.id === active || canAccessNavModule(role, t.slug)).map((t) => {
        const on = t.id === active;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              on
                ? "border-sky-600 text-slate-900 dark:border-sky-400 dark:text-[var(--color-heading)]"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-[var(--color-text-muted)] dark:hover:text-zinc-200"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
