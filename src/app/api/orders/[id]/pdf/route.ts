import { NextRequest, NextResponse } from "next/server";
import { generateOrderPdf } from "@/lib/order-export";
import { getSession } from "@/lib/auth";
import { hasRole, ORDER_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";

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
  try {
    const pdf = await generateOrderPdf(id, scope);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="siparis-${id}.pdf"`,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "PDF oluşturulamadı." },
      { status: 404 },
    );
  }
}
