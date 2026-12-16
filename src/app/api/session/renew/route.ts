import { NextResponse } from "next/server";
import { renewSession } from "@/lib/auth";

export async function POST() {
  const remainingMs = await renewSession();
  if (remainingMs === null) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  return NextResponse.json({ ok: true, expiresInMs: remainingMs });
}
