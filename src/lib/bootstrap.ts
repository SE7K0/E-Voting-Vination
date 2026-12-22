import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPeriodCode } from "@/lib/format";

const DEFAULT_WALLETS = [
  { name: "Tunai", type: "cash", balance: 0, color: "#059669" },
  { name: "Rekening Bank", type: "bank", balance: 0, color: "#0284C7" },
  { name: "E-Wallet", type: "ewallet", balance: 0, color: "#0D9488" },
] as const;

const DEFAULT_CATEGORIES = [
  // Pemasukan
  { name: "Gaji", type: "income", icon: "briefcase", color: "#059669" },
  { name: "Uang Saku", type: "income", icon: "wallet", color: "#10B981" },
  { name: "Bonus", type: "income", icon: "gift", color: "#0D9488" },
  { name: "Usaha", type: "income", icon: "store", color: "#0284C7" },
  { name: "Lainnya", type: "income", icon: "plus-circle", color: "#64748B" },
  // Pengeluaran
  { name: "Makanan", type: "expense", icon: "utensils", color: "#F97316" },
  { name: "Transportasi", type: "expense", icon: "car", color: "#0284C7" },
  { name: "Belanja", type: "expense", icon: "shopping-bag", color: "#EC4899" },
  { name: "Tagihan", type: "expense", icon: "receipt", color: "#EF4444" },
  { name: "Kesehatan", type: "expense", icon: "heart-pulse", color: "#10B981" },
  { name: "Hiburan", type: "expense", icon: "sparkles", color: "#8B5CF6" },
  { name: "Pendidikan", type: "expense", icon: "graduation-cap", color: "#0EA5E9" },
  { name: "Lainnya", type: "expense", icon: "tag", color: "#64748B" },
] as const;

export async function ensureUserDefaults(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  const [walletCheck, catCheck] = await Promise.all([
    supabase
      .from("wallets")
      .select("id", { count: "exact", head: true })
      .eq("userid", userId),
    supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("userid", userId),
  ]);

  if (!walletCheck.error && (walletCheck.count ?? 0) === 0) {
    await supabase.from("wallets").insert(
      DEFAULT_WALLETS.map((w) => ({
        userid: userId,
        name: w.name,
        type: w.type,
        balance: w.balance,
        color: w.color,
      }))
    );
  }

  if (!catCheck.error && (catCheck.count ?? 0) === 0) {
    await supabase.from("categories").insert(
      DEFAULT_CATEGORIES.map((c) => ({
        userid: userId,
        name: c.name,
        type: c.type,
        icon: c.icon,
        color: c.color,
      }))
    );
  }
}

export function extractPeriodFromDate(dateIso?: string): string {
  if (!dateIso) return getCurrentPeriodCode();
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return getCurrentPeriodCode();
  const m = d.getMonth() + 1;
  return `${d.getFullYear()}${m < 10 ? "0" : ""}${m}`;
}

export async function generateSequentialCode(
  supabase: SupabaseClient,
  prefix: "TRX" | "TRF" | "HTG" | "SMP" | "KLD",
  dateIso?: string
): Promise<string> {
  const period = extractPeriodFromDate(dateIso);
  const { data, error } = await supabase.rpc("generate_monetra_code", {
    p_prefix: prefix,
    p_period: period,
  });
  if (error || !data) {
    throw new Error(
      `Gagal membuat kode unik otomatis (${prefix}): ${error?.message || "RPC unavailable"}`
    );
  }
  return String(data);
}

export async function previewSequentialCode(
  supabase: SupabaseClient,
  prefix: "TRX" | "TRF" | "HTG" | "SMP" | "KLD",
  dateIso?: string
): Promise<string> {
  const period = extractPeriodFromDate(dateIso);
  const { data, error } = await supabase.rpc("preview_monetra_code", {
    p_prefix: prefix,
    p_period: period,
  });
  if (error || !data) {
    return `${prefix}-${period}-001`;
  }
  return String(data);
}

export async function adjustWalletBalance(
  supabase: SupabaseClient,
  userId: string,
  walletId: string,
  delta: number
): Promise<void> {
  const { data: wallet, error: readErr } = await supabase
    .from("wallets")
    .select("id, balance")
    .eq("id", walletId)
    .eq("userid", userId)
    .single();

  if (readErr || !wallet) {
    throw new Error("Dompet tidak ditemukan.");
  }

  const nextBalance = Number(wallet.balance || 0) + Number(delta || 0);
  const { error: updErr } = await supabase
    .from("wallets")
    .update({ balance: nextBalance })
    .eq("id", walletId)
    .eq("userid", userId);

  if (updErr) {
    throw new Error(`Gagal memperbarui saldo dompet: ${updErr.message}`);
  }
}
