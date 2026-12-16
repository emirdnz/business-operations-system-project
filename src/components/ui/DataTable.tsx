"use client";

import React from "react";
import { ERP_TABLE, ERP_TABLE_WRAP } from "@/lib/ui-classes";

export interface ColumnDef<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T) => React.ReactNode;
  className?: string;
  hiddenOnMobile?: boolean;
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  renderMobileCard?: (row: T) => React.ReactNode;
}

export function DataTable<T extends { id?: string | number }>({
  data,
  columns,
  emptyMessage = "Henüz kayıt bulunamadı.",
  onRowClick,
  renderMobileCard,
}: DataTableProps<T>) {
  if (!data?.length) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center erp-card rounded-2xl p-8 text-center">
        <p className="text-sm text-slate-500 dark:text-[var(--color-text-muted)]">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      <div className="block space-y-4 sm:hidden">
        {data.map((row, i) => {
          const key = row.id ?? i;
          if (renderMobileCard) {
            return (
              <div
                key={key}
                onClick={() => onRowClick?.(row)}
                className={onRowClick ? "cursor-pointer" : ""}
              >
                {renderMobileCard(row)}
              </div>
            );
          }
          return (
            <div
              key={key}
              onClick={() => onRowClick?.(row)}
              className={`erp-card rounded-xl p-4 ${onRowClick ? "erp-card-interactive cursor-pointer" : ""}`}
            >
              <div className="space-y-2">
                {columns.map((col, idx) => (
                  <div
                    key={idx}
                    className={`flex justify-between gap-4 text-sm ${col.hiddenOnMobile ? "hidden" : ""}`}
                  >
                    <span className="font-medium text-slate-500 dark:text-[var(--color-text-muted)]">
                      {col.header}:
                    </span>
                    <span className="text-right text-slate-900 dark:text-[var(--color-heading)]">
                      {col.cell
                        ? col.cell(row)
                        : col.accessorKey
                          ? String(row[col.accessorKey] ?? "—")
                          : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className={`hidden sm:block ${ERP_TABLE_WRAP}`}>
        <table className={ERP_TABLE}>
          <thead>
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  className={`${col.hiddenOnMobile ? "hidden lg:table-cell" : ""} ${col.className || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIndex) => {
              const key = row.id ?? rowIndex;
              return (
                <tr
                  key={key}
                  onClick={() => onRowClick?.(row)}
                  className={onRowClick ? "cursor-pointer" : ""}
                >
                  {columns.map((col, colIndex) => (
                    <td
                      key={colIndex}
                      className={`${col.hiddenOnMobile ? "hidden lg:table-cell" : ""} ${col.className || ""}`}
                    >
                      {col.cell
                        ? col.cell(row)
                        : col.accessorKey
                          ? String(row[col.accessorKey] ?? "—")
                          : "—"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
