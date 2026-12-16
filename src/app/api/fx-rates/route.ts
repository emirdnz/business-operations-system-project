import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { clearFxRatesCache, fetchFxRates } from "@/lib/fx-rates";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  if (refresh) clearFxRatesCache();
  const rates = await fetchFxRates({ refresh });
  if (rates.source === "FALLBACK") {
    clearFxRatesCache();
    return NextResponse.json({ error: "Güncel kur alınamadı." }, { status: 503 });
  }
  return NextResponse.json(rates);
}
