import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildMrpPrintHtml } from "@/lib/mrp-print";
import { demoFilter } from "@/lib/demo-scope";

export async function GET(
  req: Request,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const scope = demoFilter(session);

  const html = await buildMrpPrintHtml(params.id, scope.isDemo);

  if (!html) {
    return new NextResponse("Hammadde ihtiyaç listesi (BOM) bulunamadı veya yetkiniz yok.", { status: 404 });
  }

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
