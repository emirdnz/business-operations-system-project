import type { ReactNode } from "react";
import { ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export type ErpTableColumn = {
  key: string;
  header: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
};

type ErpTableProps<T> = {
  columns: ErpTableColumn[];
  rows: T[];
  rowKey: (row: T) => string;
  cell: (row: T, colKey: string) => ReactNode;
  empty?: ReactNode;
  className?: string;
};

const alignCls = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
} as const;

export function ErpTable<T>({
  columns,
  rows,
  rowKey,
  cell,
  empty = "Henüz kayıt yok.",
  className = "",
}: ErpTableProps<T>) {
  return (
    <div className={`${ERP_TABLE_WRAP} ${className}`}>
      <table className={ERP_TABLE}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`${alignCls[c.align ?? "left"]} ${c.className ?? ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="!py-12 text-center text-[var(--color-text-muted)]"
              >
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((c) => (
                  <td key={c.key} className={alignCls[c.align ?? "left"]}>
                    {cell(row, c.key)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
