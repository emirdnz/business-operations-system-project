import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type SeqTarget =
  | { table: "Order"; column: "orderNo" }
  | { table: "Quote"; column: "quoteNo" }
  | { table: "QuickExpense"; column: "expenseNo" }
  | { table: "WorkOrder"; column: "workOrderNo" }
  | { table: "FisBaslik"; column: "fisNo" }
  | { table: "Dekont"; column: "dekontNo" }
  | { table: "QualityCheck"; column: "qualityNo" };

async function nextSeq(client: any, target: SeqTarget, prefix: string, pad = 4): Promise<string> {
  const table = Prisma.raw(`"${target.table}"`);
  const col = Prisma.raw(`"${target.column}"`);
  const start = prefix.length + 1;
  const rows = (await client.$queryRaw`
    SELECT MAX(CAST(SUBSTRING(${col} FROM ${start}::int) AS BIGINT)) AS "max"
    FROM ${table}
    WHERE ${col} LIKE ${prefix + "%"}
      AND SUBSTRING(${col} FROM ${start}::int) ~ '^[0-9]{1,15}$'`) as { max: bigint | number | null }[];
  const max = rows[0]?.max == null ? 0 : Number(rows[0].max);
  return `${prefix}${String(max + 1).padStart(pad, "0")}`;
}

export async function nextOrderNo(): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(prisma, { table: "Order", column: "orderNo" }, `SIP-${year}-`);
}

export async function nextQuoteNo(): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(prisma, { table: "Quote", column: "quoteNo" }, `TEK-${year}-`);
}

export async function nextExpenseNo(): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(prisma, { table: "QuickExpense", column: "expenseNo" }, `GDR-${year}-`);
}

export async function nextWorkOrderNo(txClient: any = prisma): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(txClient, { table: "WorkOrder", column: "workOrderNo" }, `IS-${year}-`);
}

export async function nextFisNo(typePrefix: string, txClient: any = prisma): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(txClient, { table: "FisBaslik", column: "fisNo" }, `${typePrefix}-${year}-`);
}

export async function nextDekontNo(txClient: any = prisma): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(txClient, { table: "Dekont", column: "dekontNo" }, `DK-${year}-`);
}

export async function nextQualityNo(txClient: any = prisma): Promise<string> {
  const year = new Date().getFullYear();
  return nextSeq(txClient, { table: "QualityCheck", column: "qualityNo" }, `QC-${year}-`);
}
