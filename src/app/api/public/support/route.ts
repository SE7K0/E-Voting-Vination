import { NextRequest, NextResponse } from "next/server";
import { callGas } from "@/lib/gas";
import { handleApiError } from "@/lib/api-error";
import type { SupportWallResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = (searchParams.get("categoryId") || "ALL").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(searchParams.get("limit") || "8", 10) || 8));
    const skipCache = searchParams.get("nocache") === "1";

    const cacheKey = `support:${categoryId}:${page}:${limit}`;
    const data = await callGas<SupportWallResponse>(
      "getSupportWall",
      { categoryId, page, limit },
      { cacheKey, ttlMs: 6000, skipCache }
    );

    return NextResponse.json(
      { ok: true, data },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
