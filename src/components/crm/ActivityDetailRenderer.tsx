"use client";

import { ArrowRight } from "lucide-react";

type ParsedChange = {
  field: string;
  oldVal: string;
  newVal: string;
};

function parseChangeItem(item: string): ParsedChange | null {
  const quoted = item.match(/^([^:]+):\s*"(.*?)"\s*->\s*"(.*?)"$/);
  if (quoted) {
    return { field: quoted[1].trim(), oldVal: quoted[2], newVal: quoted[3] };
  }
  const plain = item.match(/^([^:]+):\s*([^\s].*?)\s*->\s*(.*?)$/);
  if (plain) {
    return { field: plain[1].trim(), oldVal: plain[2], newVal: plain[3] };
  }
  return null;
}

function ChangeValueBadge({
  value,
  variant,
  isVade,
}: {
  value: string;
  variant: "old" | "new";
  isVade: boolean;
}) {
  const display = value?.trim() || "—";
  const base = isVade ? "erp-activity-term-badge" : "erp-activity-value-badge";
  const tone =
    variant === "old"
      ? `${base} ${base}--muted`
      : `${base} ${base}--active`;

  return <span className={tone}>{display}</span>;
}

function ChangeRow({ field, oldVal, newVal }: ParsedChange) {
  const isVade = field === "Vade";

  return (
    <div className="erp-activity-change-row">
      <span className="erp-activity-change-label">{field}</span>
      <div className="erp-activity-change-flow">
        <ChangeValueBadge value={oldVal} variant="old" isVade={isVade} />
        <ArrowRight className="erp-activity-change-arrow h-3.5 w-3.5 shrink-0" aria-hidden />
        <ChangeValueBadge value={newVal} variant="new" isVade={isVade} />
      </div>
    </div>
  );
}

export default function ActivityDetailRenderer({ detail }: { detail: string }) {
  if (!detail) return null;
  const items = detail.split(" · ");

  return (
    <div className="erp-activity-detail mt-2 border-t border-slate-100/80 pt-2 dark:border-slate-800/60">
      {items.map((item, idx) => {
        const change = parseChangeItem(item);
        if (change) {
          return <ChangeRow key={idx} {...change} />;
        }

        const vadeOnly = item.match(/^Vade:\s*(.+)$/);
        if (vadeOnly) {
          return (
            <div key={idx} className="erp-activity-static-row">
              <span className="erp-activity-change-label">Vade</span>
              <span className="erp-activity-term-badge erp-activity-term-badge--active">
                {vadeOnly[1].trim()}
              </span>
            </div>
          );
        }

        return (
          <p key={idx} className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {item}
          </p>
        );
      })}
    </div>
  );
}
