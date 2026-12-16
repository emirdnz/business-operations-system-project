import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { hasRole, ORDER_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";
import { buildOrderExcel } from "@/lib/document-excel";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (!hasRole(session.role, ORDER_VIEW_ROLES)) {
    return NextResponse.json({ error: "Siparişi görme yetkiniz yok." }, { status: 403 });
  }

  const { id } = await params;
  const scope = demoFilter(session);
  const file = await buildOrderExcel(id, scope.isDemo);
  if (!file) return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 });

  return new NextResponse(file.buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${file.fileName.replace(/[^ -~]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    },
  });
}
