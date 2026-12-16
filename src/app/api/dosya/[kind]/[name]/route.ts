import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { FINANCE_ROLES, withViewer } from "@/lib/role-flags";
import { isSafeUploadName, readUpload, type UploadKind } from "@/lib/uploads";

export const dynamic = "force-dynamic";

const GORUNTULEYEN: Record<UploadKind, readonly string[] | "HERKES"> = {
  personel: withViewer(["ADMIN", "YONETIM", "MUHASEBE"]),
  invoices: withViewer([...FINANCE_ROLES]),
  orders: "HERKES",
  belgeler: "HERKES",
};

export async function GET(_req: Request, ctx: { params: Promise<{ kind: string; name: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });

  const { kind, name } = await ctx.params;
  if (!isSafeUploadName(kind, name)) return NextResponse.json({ error: "Geçersiz dosya." }, { status: 400 });

  const izin = GORUNTULEYEN[kind];
  if (izin !== "HERKES" && !izin.includes(session.role)) {
    return NextResponse.json({ error: "Bu dosyayı görme yetkiniz yok." }, { status: 403 });
  }

  const dosya = await readUpload(kind, name);
  if (!dosya) return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 404 });

  return new NextResponse(new Uint8Array(dosya.data), {
    headers: {
      "Content-Type": dosya.contentType,
      "Content-Disposition": `${dosya.inline ? "inline" : "attachment"}; filename="${name}"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
    },
  });
}
