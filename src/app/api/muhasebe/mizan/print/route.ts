import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getMizan } from "@/app/modul/muhasebe/actions";
import { buildMizanPrintHtml } from "@/lib/mizan-print";
import { demoFilter } from "@/lib/demo-scope";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }

  const baslangicStr = req.nextUrl.searchParams.get("baslangic");
  const bitisStr = req.nextUrl.searchParams.get("bitis");

  const yil = new Date().getFullYear();
  const baslangic = baslangicStr ? new Date(baslangicStr) : new Date(yil, 0, 1);
  const bitis = bitisStr ? new Date(bitisStr) : new Date();

  if (Number.isNaN(baslangic.getTime()) || Number.isNaN(bitis.getTime())) {
    return NextResponse.json({ error: "Geçersiz tarih aralığı." }, { status: 400 });
  }

  const res = await getMizan(baslangic, bitis);
  if (!res.success || !res.data) {
    return NextResponse.json({ error: res.error ?? "Mizan alınamadı." }, { status: 400 });
  }

  const scope = demoFilter(session);
  const html = await buildMizanPrintHtml(
    res.data,
    res.genelToplam ?? { borc: 0, alacak: 0, bakiyeBorc: 0, bakiyeAlacak: 0 },
    baslangic,
    bitis,
    scope.isDemo,
  );

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
