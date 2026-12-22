import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { ensureUserDefaults, previewSequentialCode } from "@/lib/bootstrap";
import { isGeminiConfigured } from "@/lib/gemini";

export async function GET() {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const { supabase, user } = auth;
    await ensureUserDefaults(supabase, user.id);

    const [walletsRes, categoriesRes, trxCode, trfCode, htgCode, smpCode, kldCode] =
      await Promise.all([
        supabase
          .from("wallets")
          .select("*")
          .eq("userid", user.id)
          .order("createdat", { ascending: true }),
        supabase
          .from("categories")
          .select("*")
          .eq("userid", user.id)
          .order("type", { ascending: true })
          .order("name", { ascending: true }),
        previewSequentialCode(supabase, "TRX"),
        previewSequentialCode(supabase, "TRF"),
        previewSequentialCode(supabase, "HTG"),
        previewSequentialCode(supabase, "SMP"),
        previewSequentialCode(supabase, "KLD"),
      ]);

    if (walletsRes.error) {
      return NextResponse.json({ error: walletsRes.error.message }, { status: 500 });
    }
    if (categoriesRes.error) {
      return NextResponse.json({ error: categoriesRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email || "",
        name:
          (user.user_metadata?.full_name as string) ||
          (user.user_metadata?.name as string) ||
          user.email?.split("@")[0] ||
          "Pengguna",
      },
      wallets: (walletsRes.data || []).map((w) => ({
        ...w,
        balance: Number(w.balance || 0),
      })),
      categories: categoriesRes.data || [],
      nextCodes: {
        TRX: trxCode,
        TRF: trfCode,
        HTG: htgCode,
        SMP: smpCode,
        KLD: kldCode,
      },
      geminiConfigured: isGeminiConfigured(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan server.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
