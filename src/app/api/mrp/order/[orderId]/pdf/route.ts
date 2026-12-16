import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildOrderMrpPrintHtml } from "@/lib/mrp-print";
import { demoFilter } from "@/lib/demo-scope";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const resolvedParams = await params;
  const session = await getSession();
  if (!session) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const scope = demoFilter(session);

  const html = await buildOrderMrpPrintHtml(resolvedParams.orderId, scope.isDemo);

  if (!html) {
    return new NextResponse("Bu siparişe ait hammadde ihtiyaç listesi (BOM) bulunamadı veya yetkiniz yok.", { status: 404 });
  }

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
