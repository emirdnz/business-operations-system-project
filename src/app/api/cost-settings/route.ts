import { NextResponse } from "next/server";
import { getCostCalculationSettings } from "@/lib/cost-settings";
import { getSession } from "@/lib/auth";
import { hasRole, QUOTE_VIEW_ROLES } from "@/lib/role-flags";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (!hasRole(session.role, QUOTE_VIEW_ROLES)) {
    return NextResponse.json({ error: "Maliyet ayarını görme yetkiniz yok." }, { status: 403 });
  }

  const settings = await getCostCalculationSettings();
  return NextResponse.json(settings);
}
