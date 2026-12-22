import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { callGas, invalidatePublicCache } from "@/lib/gas";
import { handleApiError, unauthorizedResponse } from "@/lib/api-error";
import type { AdminTransactionsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = (searchParams.get("status") || "ALL").trim().toUpperCase();
    const categoryId = (searchParams.get("categoryId") || "ALL").trim();
    const search = (searchParams.get("search") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "15", 10) || 15));

    const data = await callGas<AdminTransactionsResponse>(
      "getAdminTransactions",
      { status, categoryId, search, page, limit },
      { skipCache: true }
    );

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const body = (await request.json()) as {
      kodeTransaksi?: string;
      status?: string;
      catatanAdmin?: string;
    };

    const data = await callGas("updateTransactionStatus", {
      kodeTransaksi: String(body.kodeTransaksi || "").trim(),
      status: String(body.status || "").trim().toUpperCase(),
      catatanAdmin: String(body.catatanAdmin || "").trim(),
    });

    invalidatePublicCache();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}
