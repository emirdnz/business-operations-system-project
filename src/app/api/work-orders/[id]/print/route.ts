import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { buildWorkOrderPrintHtml } from "@/lib/work-order-print";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }
  const { id } = await params;
  const scope = demoFilter(session);
  const html = await buildWorkOrderPrintHtml(id, scope.isDemo);
  if (!html) {
    return NextResponse.json({ error: "İş emri bulunamadı." }, { status: 404 });
  }
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
