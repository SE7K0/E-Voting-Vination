import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { callGas } from "@/lib/gas";
import { handleApiError, unauthorizedResponse } from "@/lib/api-error";
import type { AdminOverviewResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const data = await callGas<AdminOverviewResponse>("getAdminOverview", {}, { skipCache: true });
    return NextResponse.json(
      { ok: true, data },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
