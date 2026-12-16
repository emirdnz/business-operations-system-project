import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { hasRole, ORDER_VIEW_ROLES, REPORT_VIEW_ROLES } from "@/lib/role-flags";
import { demoFilter } from "@/lib/demo-scope";
import {
  fetchSiparis,
  fetchTeklif,
  fetchFinans,
  fetchUretim,
  fetchFaturaReport as fetchFatura,
  fetchCariReport as fetchCari,
  fetchStokReport as fetchStok,
  fetchSatinalmaReport as fetchSatinalma,
  fetchKaliteReport as fetchKalite,
  fetchPersonelReport as fetchPersonel,
  renderExcel,
  renderHtml,
  renderPdf,
  type ReportId,
  REPORT_LABELS,
} from "@/lib/reports";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }
  const scope = demoFilter(session);
  const searchParams = req.nextUrl.searchParams;
  
  const report = (searchParams.get("report") as ReportId) ?? "siparis";
  const format = searchParams.get("format") ?? "html";

  if (!hasRole(session.role, report === "siparis" ? ORDER_VIEW_ROLES : REPORT_VIEW_ROLES)) {
    return NextResponse.json({ error: "Bu raporu görme yetkiniz yok." }, { status: 403 });
  }

  const filters = {
    from: searchParams.get("from") || undefined,
    to: searchParams.get("to") || undefined,
    status: searchParams.get("status") || undefined,
    q: searchParams.get("q") || undefined,
  };

  let result;
  switch (report) {
    case "siparis":
      result = await fetchSiparis(scope.isDemo, filters);
      break;
    case "teklif":
      result = await fetchTeklif(scope.isDemo, filters);
      break;
    case "finans":
      result = await fetchFinans(scope.isDemo, filters);
      break;
    case "uretim":
      result = await fetchUretim(scope.isDemo, filters);
      break;
    case "fatura":
      result = await fetchFatura(scope.isDemo, filters);
      break;
    case "cari":
      result = await fetchCari(scope.isDemo, filters);
      break;
    case "stok":
      result = await fetchStok(scope.isDemo, filters);
      break;
    case "satinalma":
      result = await fetchSatinalma(scope.isDemo, filters);
      break;
    case "kalite":
      result = await fetchKalite(scope.isDemo, filters);
      break;
    case "personel":
      result = await fetchPersonel(scope.isDemo, filters);
      break;
    default:
      return NextResponse.json({ error: "Bilinmeyen rapor tipi" }, { status: 400 });
  }

  if (format === "xlsx") {
    const buf = await renderExcel(result, scope.isDemo);
    const dateStr = new Date().toLocaleDateString("tr-TR").replace(/\./g, "");
    return new NextResponse(buf as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${report}_raporu_${dateStr}.xlsx"`,
      },
    });
  }

  if (format === "pdf") {
    const buf = await renderPdf(result, scope.isDemo);
    const dateStr = new Date().toLocaleDateString("tr-TR").replace(/\./g, "");
    return new NextResponse(buf as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${report}_raporu_${dateStr}.pdf"`,
      },
    });
  }

  const html = await renderHtml(result, scope.isDemo);
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

