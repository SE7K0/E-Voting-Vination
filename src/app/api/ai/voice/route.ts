import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { parseVoiceFinanceWithGemini } from "@/lib/gemini";
import { getLocalDateTimeInputValue } from "@/lib/format";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const body = await request.json();

    const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
    const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64 : "";
    const audioMimeType =
      typeof body.audioMimeType === "string" ? body.audioMimeType : "audio/webm";
    const clientNow =
      typeof body.clientNow === "string" && body.clientNow
        ? body.clientNow
        : getLocalDateTimeInputValue();

    if (!transcript && !audioBase64) {
      return NextResponse.json(
        { error: "Tidak ada suara atau teks yang diterima. Silakan coba rekam ulang." },
        { status: 400 }
      );
    }

    // Max ~8MB base64 audio guard
    if (audioBase64 && audioBase64.length > 11_000_000) {
      return NextResponse.json(
        { error: "Durasi rekaman terlalu panjang. Mohon rekam lebih singkat (maksimal ~2 menit)." },
        { status: 400 }
      );
    }

    const [walletsRes, categoriesRes, savingsRes] = await Promise.all([
      supabase.from("wallets").select("name").eq("userid", user.id),
      supabase.from("categories").select("name, type").eq("userid", user.id),
      supabase.from("savingsgoals").select("name").eq("userid", user.id),
    ]);

    const walletNames = (walletsRes.data || []).map((w) => w.name);
    const incomeCategories = (categoriesRes.data || [])
      .filter((c) => c.type === "income")
      .map((c) => c.name);
    const expenseCategories = (categoriesRes.data || [])
      .filter((c) => c.type === "expense")
      .map((c) => c.name);
    const savingsGoalNames = (savingsRes.data || []).map((s) => s.name);

    const result = await parseVoiceFinanceWithGemini({
      transcript: transcript || undefined,
      audioBase64: audioBase64 || undefined,
      audioMimeType,
      walletNames,
      incomeCategories,
      expenseCategories,
      savingsGoalNames,
      todayIso: clientNow,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Gagal memproses rekaman suara dengan AI.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
