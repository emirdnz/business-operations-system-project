import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { demoFilter } from "@/lib/demo-scope";
import { getCompanySettings } from "@/lib/settings-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  }

  const { isDemo } = demoFilter(session);

  try {
    const settings = await getCompanySettings(isDemo);

    if (settings?.logo) {
      const match = settings.logo.match(/^data:(image\/\w+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        const buffer = Buffer.from(base64Data, "base64");

        return new NextResponse(buffer, {
          headers: {
            "Content-Type": mimeType,
            "Cache-Control": "private, max-age=60",
          },
        });
      }
    }
  } catch (error) {
    console.error("Failed to load dynamic logo:", error);
  }

  return new NextResponse(null, { status: 404 });
}
