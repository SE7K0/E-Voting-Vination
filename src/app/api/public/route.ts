import { NextRequest, NextResponse } from "next/server";
import { callGas } from "@/lib/gas";
import { handleApiError } from "@/lib/api-error";
import type { PublicDataResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = (searchParams.get("categoryId") || "ALL").trim();
    const search = (searchParams.get("search") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));
    const skipCache = searchParams.get("nocache") === "1";

    const cacheKey = `public:${categoryId}:${search.toLowerCase()}:${page}:${limit}`;
    const data = await callGas<PublicDataResponse>(
      "getPublicData",
      { categoryId, search, page, limit },
      { cacheKey, ttlMs: 8000, skipCache }
    );

    // Pertahanan berlapis (Defense-in-Depth):
    // Jika leaderboardVisible === false, pastikan tidak ada satupun skor / peringkat yang lolos ke browser publik.
    if (!data.leaderboardVisible) {
      data.leaderboard = [];
      data.totalVotesPublic = null;
      data.candidates = data.candidates.map((cand) => {
        const sanitized = { ...cand };
        delete sanitized.totalVotes;
        return sanitized;
      });
    }

    return NextResponse.json(
      { ok: true, data },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
