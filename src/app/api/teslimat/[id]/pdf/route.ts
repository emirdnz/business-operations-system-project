import { NextRequest, NextResponse } from "next/server";
import { generateDeliveryNotePdf } from "@/lib/delivery-export";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });

  const { id } = await params;
  const scope = demoFilter(session);
  try {
    const pdf = await generateDeliveryNotePdf(id, scope);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="teslimat-fisi-${id}.pdf"`,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "İrsaliye / Fiş PDF oluşturulamadı." },
      { status: 404 },
    );
  }
}
