"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";

export type FinansKpi = {
  label: string;
  value: string;
  icon: ReactNode;
  accent: string;
  hint?: string;
};

export default function FinansKpiStrip({ items }: { items: FinansKpi[] }) {
  return (
    <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
      {items.map((c, i) => (
        <motion.div
          key={c.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="group relative overflow-hidden rounded-2xl erp-glass p-5"
        >
          <div
            aria-hidden
            className={`absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br ${c.accent} opacity-[0.12] transition group-hover:opacity-20`}
          />
          <div
            className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${c.accent} text-white`}
          >
            {c.icon}
          </div>
          <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[var(--color-heading)]">
            {c.value}
          </p>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-[var(--color-text-muted)]">{c.label}</p>
          {c.hint && (
            <p className="mt-2 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-[var(--color-text-muted)]">
              {c.hint}
            </p>
          )}
        </motion.div>
      ))}
    </section>
  );
}
