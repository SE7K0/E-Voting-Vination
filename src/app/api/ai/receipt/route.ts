import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { parseReceiptImageWithGemini } from "@/lib/gemini";
import { getLocalDateTimeInputValue } from "@/lib/format";

const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const body = await request.json();

    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType.toLowerCase() : "image/jpeg";
    const clientNow =
      typeof body.clientNow === "string" && body.clientNow
        ? body.clientNow
        : getLocalDateTimeInputValue();

    if (!imageBase64) {
      return NextResponse.json({ error: "Gambar struk tidak ditemukan." }, { status: 400 });
    }
    if (!ALLOWED_MIMES.includes(mimeType)) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, atau WebP." },
        { status: 400 }
      );
    }
    // ~5MB raw image -> ~6.8MB base64
    if (imageBase64.length > 7_200_000) {
      return NextResponse.json(
        { error: "Ukuran gambar melebihi batas 5 MB. Silakan pilih gambar yang lebih ringan." },
        { status: 400 }
      );
    }

    const { data: catData } = await supabase
      .from("categories")
      .select("name")
      .eq("userid", user.id)
      .eq("type", "expense");

    const expenseCategories = (catData || []).map((c) => c.name);

    const parsed = await parseReceiptImageWithGemini({
      imageBase64,
      mimeType,
      expenseCategories,
      todayIso: clientNow,
    });

    return NextResponse.json(parsed);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal membaca struk dengan AI.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
