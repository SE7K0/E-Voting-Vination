"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  Mail,
  Mic,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

interface AuthScreenProps {
  onSuccess: () => void;
}

export function AuthScreen({ onSuccess }: AuthScreenProps) {
  const { showToast } = useToast();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured) {
      showToast(
        "Lengkapi kredensial Supabase di file .env.local terlebih dahulu (lihat PANDUAN_DEPLOY.md).",
        "warning"
      );
      return;
    }

    const cleanEmail = email.trim();
    const cleanPassword = password;
    const cleanName = name.trim();

    if (!cleanEmail || !cleanPassword) {
      showToast("Email dan kata sandi wajib diisi.", "warning");
      return;
    }
    if (cleanPassword.length < 6) {
      showToast("Kata sandi minimal 6 karakter.", "warning");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: { full_name: cleanName || cleanEmail.split("@")[0] },
          },
        });
        if (error) throw error;
        if (data.session) {
          showToast("Akun berhasil dibuat! Selamat datang di Monetra.", "success");
          onSuccess();
        } else {
          showToast(
            "Pendaftaran berhasil! Cek email Anda untuk verifikasi, lalu silakan masuk.",
            "success"
          );
          setMode("login");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        });
        if (error) throw error;
        showToast("Berhasil masuk ke Monetra.", "success");
        onSuccess();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memproses akun.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const highlights = [
    { icon: Mic, label: "Catat lewat Suara (Mikrofon)" },
    { icon: Camera, label: "Scan Foto Struk Otomatis" },
    { icon: FileText, label: "Laporan PDF Rapi 1 Baris" },
    { icon: CalendarClock, label: "Hutang, Dana Darurat & Kalender" },
    { icon: Sparkles, label: "AI Assistant Keuangan Pribadi" },
  ];

  return (
    <div className="min-h-screen bg-[#F4F9F7] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="relative lg:w-[48%] bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white px-6 py-10 sm:px-12 lg:py-16 flex flex-col justify-between overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-300/15 blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 bg-white/15 backdrop-blur-sm border border-white/25 rounded-2xl px-3.5 py-2">
            <div className="w-8 h-8 rounded-xl bg-white text-emerald-700 flex items-center justify-center shadow-sm">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">Monetra</span>
          </div>

          <h1 className="mt-8 text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
            Catat keuangan semudah ngobrol & foto struk.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-emerald-50/90 max-w-md leading-relaxed">
            Satu aplikasi segar untuk mengatur dompet, hutang & piutang, dana darurat,
            kalender jatuh tempo, laporan PDF ringkas, hingga asisten AI pribadi Anda.
          </p>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 backdrop-blur-xs"
                >
                  <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 mt-8 pt-6 border-t border-white/15 flex items-center gap-2 text-xs text-emerald-50/85">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Data tersimpan aman di Cloud pribadi Anda & sinkron otomatis HP + Laptop.</span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          {!configured && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
                Konfigurasi Cloud Diperlukan
              </p>
              <p className="mt-1 text-xs leading-relaxed">
                File <code className="font-mono bg-amber-100 px-1 rounded">.env.local</code> belum
                berisi kredensial Supabase Anda. Ikuti panduan mudah di{" "}
                <code className="font-mono bg-amber-100 px-1 rounded">PANDUAN_DEPLOY.md</code>{" "}
                untuk menghubungkan Supabase & Gemini AI dalam 5 menit.
              </p>
            </div>
          )}

          <div className="rounded-3xl bg-white border border-emerald-100/90 shadow-xl shadow-teal-900/5 p-6 sm:p-8">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 mb-6">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                  mode === "login"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={`flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                  mode === "register"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <h2 className="text-xl font-extrabold text-slate-900">
              {mode === "login" ? "Selamat datang kembali" : "Buat akun Monetra"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {mode === "login"
                ? "Masuk untuk melanjutkan catatan keuangan Anda."
                : "Gratis! Dompet & kategori awal akan disiapkan otomatis."}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nama Panggilan
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Alamat Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm py-3 shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <span>{mode === "login" ? "Masuk ke Monetra" : "Daftar & Mulai"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Privasi penuh: data Anda terlindungi Row Level Security per akun.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
