import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { ortalaTumHucreler } from "@/lib/excel-style";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { hasRole, FINANCE_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter, sharedScope } from "@/lib/demo-scope";
import { EXPORT_TYPES, type ExportType } from "@/lib/luca-schema";
import { orderPartyName } from "@/lib/order-party";
import { musteriTarafi } from "@/lib/fatura-yonu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fmtDate(d: Date | null): string {
  return d ? new Intl.DateTimeFormat("tr-TR").format(d) : "";
}

async function getRows(type: ExportType, isDemo: boolean, shared: ReturnType<typeof sharedScope>, onlyNew: boolean): Promise<Record<string, unknown>[]> {
  switch (type) {
    case "customers":
      return prisma.customer.findMany({ where: { isDemo, deletedAt: null }, orderBy: { code: "asc" } });
    case "suppliers":
      return prisma.supplier.findMany({ where: { isDemo, deletedAt: null }, orderBy: { code: "asc" } });
    case "materials":
      return prisma.material.findMany({ where: { ...shared, deletedAt: null }, orderBy: { code: "asc" } });
    case "orders": {
      const orders = await prisma.order.findMany({
        where: { isDemo },
        orderBy: { createdAt: "desc" },
        include: {
          customer: { select: { companyName: true, paymentTermDays: true } },
          supplier: { select: { companyName: true, paymentTermDays: true } },
        },
      });
      return orders.map((o) => {
        const term =
          o.partyType === "TEDARIKCI"
            ? o.supplier?.paymentTermDays ?? 30
            : o.customer?.paymentTermDays ?? 30;
        const vade = new Date(o.createdAt);
        vade.setDate(vade.getDate() + term);
        return {
          orderNo: o.orderNo,
          customer: orderPartyName(o),
          status: o.status,
          source: o.source,
          totalAmount: o.totalAmount,
          currency: o.currency,
          dueDate: fmtDate(o.dueDate),
          paymentTermDays: term,
          vadeDate: fmtDate(vade),
        };
      });
    }
    case "invoices": {
      const whereClause: any = { isDemo: isDemo, status: { not: "IPTAL" } };
      if (onlyNew) {
        whereClause.lucaSynced = false;
      }
      
      const invoices = await prisma.invoice.findMany({
        where: whereClause,
        orderBy: { issueDate: "desc" },
        include: {
          customer: { select: { companyName: true, code: true } },
          supplier: { select: { companyName: true, code: true } },
          items: true,
        },
      });

      const out: Record<string, unknown>[] = [];
      for (const inv of invoices) {
        const party = musteriTarafi(inv) ? inv.customer : inv.supplier;

        if (!inv.lucaSynced) {
          await prisma.invoice.update({
            where: { id: inv.id },
            data: { lucaSynced: true, lucaSyncDate: new Date() }
          });
        }

        if (inv.items.length === 0) {
          out.push({
            invoiceNo: inv.invoiceNo,
            type: inv.type,
            partyCode: party?.code ?? "",
            partyName: party?.companyName ?? "",
            issueDate: fmtDate(inv.issueDate),
            dueDate: fmtDate(inv.dueDate),
            description: "",
            quantity: 0,
            unitPrice: 0,
            amount: 0,
            taxAmount: inv.taxAmount,
            totalAmount: inv.totalAmount,
          });
        } else {
          inv.items.forEach((item, idx) => {
            out.push({
              invoiceNo: inv.invoiceNo,
              type: inv.type,
              partyCode: party?.code ?? "",
              partyName: party?.companyName ?? "",
              issueDate: fmtDate(inv.issueDate),
              dueDate: fmtDate(inv.dueDate),
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              amount: item.amount,
              taxAmount: idx === 0 ? inv.taxAmount : 0,
              totalAmount: idx === 0 ? inv.totalAmount : 0,
            });
          });
        }
      }
      return out;
    }
  }
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }
  if (!hasRole(session.role, FINANCE_VIEW_ROLES)) {
    return NextResponse.json({ error: "Bu dosyayı indirme yetkiniz yok." }, { status: 403 });
  }

  const typeParam = req.nextUrl.searchParams.get("type") as ExportType | null;
  const template = req.nextUrl.searchParams.get("template") === "1";
  const onlyNew = req.nextUrl.searchParams.get("onlyNew") === "1";

  if (!typeParam || !(typeParam in EXPORT_TYPES)) {
    return NextResponse.json({ error: "Geçersiz tip" }, { status: 400 });
  }

  const def = EXPORT_TYPES[typeParam];
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ERP";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(def.sheet);

  sheet.columns = def.columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width ?? 18,
  }));

  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2E8F0" },
  };

  if (!template) {
    const scope = demoFilter(session);
    const shared = sharedScope(session);
    const rows = await getRows(typeParam, scope.isDemo, shared, onlyNew);
    rows.forEach((r) => sheet.addRow(r));
  }

  ortalaTumHucreler(sheet);
  const buffer = await workbook.xlsx.writeBuffer();
  const today = new Date().toISOString().slice(0, 10);
  const fileName = `${template ? "SABLON_" : ""}luca_${typeParam}_${today}.xlsx`;

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
