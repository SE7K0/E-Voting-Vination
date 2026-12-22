import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { callGas, invalidatePublicCache } from "@/lib/gas";
import { handleApiError, unauthorizedResponse } from "@/lib/api-error";
import type { EventSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const qrisBase64 = String(body.qrisBase64 || "").trim();
    if (qrisBase64 && qrisBase64.length > 4_500_000) {
      return NextResponse.json(
        { ok: false, error: "Ukuran gambar QRIS terlalu besar." },
        { status: 413 }
      );
    }

    const data = await callGas<EventSettings>("saveSettings", body);
    invalidatePublicCache();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}
