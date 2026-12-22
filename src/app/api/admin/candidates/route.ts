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
    const fotoBase64 = String(body.fotoBase64 || "").trim();
    if (fotoBase64 && fotoBase64.length > 5_000_000) {
      return NextResponse.json(
        { ok: false, error: "Ukuran foto karya terlalu besar. Kompres atau gunakan tautan URL/Google Drive." },
        { status: 413 }
      );
    }

    const data = await callGas("saveCandidate", {
      id: String(body.id || "").trim(),
      kategoriId: String(body.kategoriId || "").trim(),
      nomorUrut: String(body.nomorUrut || "01").trim(),
      nama: String(body.nama || "").trim(),
      asal: String(body.asal || "").trim(),
      judulKarya: String(body.judulKarya || "").trim(),
      deskripsi: String(body.deskripsi || "").trim(),
      fotoUrl: String(body.fotoUrl || "").trim(),
      fotoBase64,
      videoUrl: String(body.videoUrl || "").trim(),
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
    const data = await callGas("deleteCandidate", { id });
    invalidatePublicCache();
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}
