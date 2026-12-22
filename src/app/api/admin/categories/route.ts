import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { callGas, invalidatePublicCache } from "@/lib/gas";
import { handleApiError, unauthorizedResponse } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const data = await callGas("saveCategory", {
      id: String(body.id || "").trim(),
      nama: String(body.nama || "").trim(),
      tipeMedia: String(body.tipeMedia || "photo").trim(),
      deskripsi: String(body.deskripsi || "").trim(),
      urutan: Number(body.urutan || 1),
      aktif: body.aktif !== false,
    });
    invalidatePublicCache();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    const data = await callGas("deleteCategory", { id });
    invalidatePublicCache();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}
