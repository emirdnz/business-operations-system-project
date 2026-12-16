import { NextRequest, NextResponse } from "next/server";
import { buildQuotePrintHtml } from "@/lib/quote-print";
import { getSession } from "@/lib/auth";
import { hasRole, QUOTE_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (!hasRole(session.role, QUOTE_VIEW_ROLES)) {
    return NextResponse.json({ error: "Teklifi görme yetkiniz yok." }, { status: 403 });
  }

  const { id } = await params;
  const scope = demoFilter(session);
  try {
    const html = await buildQuotePrintHtml(id, scope.isDemo);
    if (!html) throw new Error("Teklif bulunamadı.");
    
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "HTML oluşturulamadı." },
      { status: 404 },
    );
  }
}
