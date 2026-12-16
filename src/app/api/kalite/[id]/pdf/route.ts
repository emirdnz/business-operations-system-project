import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildQualityCheckPrintHtml } from "@/lib/kalite-print";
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

  const html = await buildQualityCheckPrintHtml(params.id, scope.isDemo);

  if (!html) {
    return new NextResponse("Kalite kontrol formu bulunamadı veya yetkiniz yok.", { status: 404 });
  }

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
