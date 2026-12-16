import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { hasRole } from "@/lib/roles";
import { demoFilter } from "@/lib/demo-scope";
import {
  faturaBelgesi,
  tahsilatMakbuzu,
  cekSenetMakbuzu,
  kasaFisi,
  dekontBelgesi,
  muhasebeFisiBelgesi,
  giderMakbuzu,
} from "@/lib/finans-belgeler";

export const dynamic = "force-dynamic";

type Uretici = (id: string, isDemo: boolean, duzenleyen?: string) => Promise<string | null>;

const URETICILER: Record<string, Uretici> = {
  fatura: faturaBelgesi,
  tahsilat: tahsilatMakbuzu,
  "cek-senet": cekSenetMakbuzu,
  kasa: kasaFisi,
  dekont: dekontBelgesi,
  "muhasebe-fisi": muhasebeFisiBelgesi,
  gider: giderMakbuzu,
};

const YETKILI = ["ADMIN", "YONETIM", "MUHASEBE", "FINANS", "IZLEYICI"] as const;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ tur: string; id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }
  if (!hasRole(session.role, YETKILI)) {
    return NextResponse.json({ error: "Bu belgeyi görüntüleme yetkiniz yok." }, { status: 403 });
  }

  const { tur, id } = await params;
  const uret = URETICILER[tur];
  if (!uret) {
    return NextResponse.json(
      { error: `Bilinmeyen belge türü: ${tur}. Geçerli: ${Object.keys(URETICILER).join(", ")}` },
      { status: 404 },
    );
  }

  const scope = demoFilter(session);
  const html = await uret(id, scope.isDemo, session.fullName);
  if (!html) {
    return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  }

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
