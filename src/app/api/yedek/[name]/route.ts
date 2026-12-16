import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { backupFilePath } from "@/lib/backup";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Yedeği yalnız sistem yöneticisi indirebilir." }, { status: 403 });

  const { name } = await ctx.params;
  const p = await backupFilePath(name);
  if (!p) return NextResponse.json({ error: "Yedek bulunamadı." }, { status: 404 });

  const veri = await readFile(p);
  return new NextResponse(new Uint8Array(veri), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
