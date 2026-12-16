import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { hasRole, PURCHASE_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";
import { buildPurchaseRequestPrintHtml } from "@/lib/purchase-request-print";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }
  if (!hasRole(session.role, PURCHASE_VIEW_ROLES)) {
    return NextResponse.json({ error: "Satın alma talebini görme yetkiniz yok." }, { status: 403 });
  }
  const { id } = await params;
  const scope = demoFilter(session);
  const html = await buildPurchaseRequestPrintHtml(id, scope.isDemo);
  if (!html) {
    return NextResponse.json({ error: "Satın alma talebi bulunamadı." }, { status: 404 });
  }
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
