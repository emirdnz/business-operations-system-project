"use client";

import { useTransition } from "react";
import { Upload } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { importFixturesFromExcel } from "./actions";
import { useRouter } from "next/navigation";

function cellToPlain(value: unknown): string | number | boolean | null {
  if (value == null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const v = value as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (typeof v.result === "string" || typeof v.result === "number") return v.result;
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join("");
    if (typeof v.text === "string") return v.text;
  }
  return String(value);
}

async function excelToJsonRows(buffer: ArrayBuffer): Promise<Record<string, unknown>[]> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];

  const headers: string[] = [];
  const rows: Record<string, unknown>[] = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        headers[colNumber] = String(cellToPlain(cell.value) ?? "").trim();
      });
      return;
    }

    const obj: Record<string, unknown> = {};
    let hasValue = false;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const key = headers[colNumber];
      if (!key) return;
      const plain = cellToPlain(cell.value);
      if (plain != null && plain !== "") hasValue = true;
      obj[key] = plain;
    });
    if (hasValue) rows.push(obj);
  });

  return rows;
}

export default function ExcelImportButton() {
  const [pending, startTransition] = useTransition();
  const { showToast } = useToast();
  const router = useRouter();

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    startTransition(async () => {
      try {
        const data = await file.arrayBuffer();
        const jsonData = await excelToJsonRows(data);

        const res = await importFixturesFromExcel(jsonData);

        if (res.ok) {
          showToast(`Başarıyla ${res.count} demirbaş içe aktarıldı.`, "success");
          router.refresh();
        } else {
          showToast(res.error ?? "İçe aktarma hatası.", "error");
        }
      } catch (err) {
        console.error(err);
        showToast("Excel dosyası okunurken hata oluştu.", "error");
      }

      e.target.value = "";
    });
  };

  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 transition">
      <Upload className="h-3.5 w-3.5" />
      {pending ? "İçe Aktarılıyor..." : "Excel'den İçe Aktar"}
      <input
        type="file"
        accept=".xlsx, .xls, .csv"
        className="hidden"
        onChange={handleFileUpload}
        disabled={pending}
      />
    </label>
  );
}
