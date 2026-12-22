import { NextRequest, NextResponse } from "next/server";
import {
  attachAdminSessionCookie,
  clearAdminSessionCookie,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ ok: true, authenticated });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { password?: string };
    const password = String(body.password || "");

    if (!verifyAdminPassword(password)) {
      return NextResponse.json(
        { ok: false, error: "Password panel admin salah. Silakan coba lagi." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({ ok: true, authenticated: true });
    return attachAdminSessionCookie(response);
  } catch {
    return NextResponse.json({ ok: false, error: "Permintaan login tidak valid." }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true, authenticated: false });
  return clearAdminSessionCookie(response);
}
