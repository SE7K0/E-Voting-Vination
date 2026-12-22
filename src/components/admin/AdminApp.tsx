"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  CheckSquare,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Loader2,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldAlert,
  Trophy,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type {
  AdminOverviewResponse,
  AdminTransactionsResponse,
  EventSettings,
  TransactionStatus,
} from "@/lib/types";
import { formatNumber, formatRupiah } from "@/lib/format";
import { useToast } from "@/components/ui/ToastProvider";
import { LightboxModal } from "@/components/ui/LightboxModal";
import { VideoModal } from "@/components/ui/VideoModal";
import { LeaderboardTab } from "@/components/admin/LeaderboardTab";
import { TransactionsTab } from "@/components/admin/TransactionsTab";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { SettingsTab } from "@/components/admin/SettingsTab";

type AdminTab = "leaderboard" | "transactions" | "catalog" | "settings";

export function AdminApp() {
  const { showToast } = useToast();

  // Auth State
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Navigation & UI
  const [activeTab, setActiveTab] = useState<AdminTab>("transactions");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [videoPreview, setVideoPreview] = useState<{ url: string; title: string; subtitle?: string } | null>(null);

  // Overview Data (cached in state for 0ms tab switching)
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [togglingVisibility, setTogglingVisibility] = useState(false);

  // Transactions Data + Client-Side In-Memory Cache
  const txCacheRef = useRef<Map<string, AdminTransactionsResponse>>(new Map());
  const [txData, setTxData] = useState<AdminTransactionsResponse | null>(null);
  const [loadingTx, setLoadingTx] = useState(false);
  const [txStatus, setTxStatus] = useState<string>("PENDING");
  const [txCategory, setTxCategory] = useState<string>("ALL");
  const [txSearchInput, setTxSearchInput] = useState<string>("");
  const [txAppliedSearch, setTxAppliedSearch] = useState<string>("");
  const [txPage, setTxPage] = useState<number>(1);
  const [processingCode, setProcessingCode] = useState<string | null>(null);

  // Cek sesi login awal
  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((json: { authenticated?: boolean }) => {
        if (active) setAuthenticated(Boolean(json.authenticated));
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const json = (await res.json()) as {
        ok?: boolean;
        code?: string;
        data?: AdminOverviewResponse;
        error?: string;
      };
      if (json.code === "GAS_NOT_CONFIGURED") {
        setConfigError(json.error || "Backend Google Apps Script belum dihubungkan.");
        return;
      }
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat ringkasan admin.");
      }
      setConfigError(null);
      setOverview(json.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat data admin.", "error");
    } finally {
      setLoadingOverview(false);
    }
  }, [showToast]);

  const fetchTransactions = useCallback(
    async (opts?: { force?: boolean; status?: string; category?: string; search?: string; page?: number }) => {
      const st = opts?.status ?? txStatus;
      const cat = opts?.category ?? txCategory;
      const q = opts?.search ?? txAppliedSearch;
      const p = opts?.page ?? txPage;
      const cacheKey = `${st}|${cat}|${q}|${p}`;

      // Client-side In-Memory Cache: perpindahan tab/filter instan (0 detik)
      if (!opts?.force && txCacheRef.current.has(cacheKey)) {
        setTxData(txCacheRef.current.get(cacheKey)!);
        return;
      }

      setLoadingTx(true);
      try {
        const params = new URLSearchParams({
          status: st,
          categoryId: cat,
          search: q,
          page: String(p),
          limit: "12",
        });
        const res = await fetch(`/api/admin/transactions?${params.toString()}`, { cache: "no-store" });
        if (res.status === 401) {
          setAuthenticated(false);
          return;
        }
        const json = (await res.json()) as {
          ok?: boolean;
          code?: string;
          data?: AdminTransactionsResponse;
          error?: string;
        };
        if (json.code === "GAS_NOT_CONFIGURED") {
          setConfigError(json.error || "Backend Google Apps Script belum dihubungkan.");
          return;
        }
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.error || "Gagal memuat transaksi.");
        }
        txCacheRef.current.set(cacheKey, json.data);
        setTxData(json.data);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Gagal memuat daftar transaksi.", "error");
      } finally {
        setLoadingTx(false);
      }
    },
    [txStatus, txCategory, txAppliedSearch, txPage, showToast]
  );

  // Muat overview saat berhasil login
  useEffect(() => {
    if (authenticated) {
      void fetchOverview();
    }
  }, [authenticated, fetchOverview]);

  // Muat transaksi ketika tab transaksi aktif atau filter berubah
  useEffect(() => {
    if (authenticated && activeTab === "transactions" && !configError) {
      void fetchTransactions();
    }
  }, [authenticated, activeTab, configError, fetchTransactions]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loggingIn) return;
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Password salah.");
      }
      setPassword("");
      setAuthenticated(true);
      showToast("Selamat datang di Panel Admin Vination 5.", "success");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Gagal login.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setOverview(null);
    setTxData(null);
    txCacheRef.current.clear();
    showToast("Anda telah keluar dari panel admin.", "info");
  };

  const handleRefreshAll = async () => {
    txCacheRef.current.clear();
    await Promise.all([
      fetchOverview(),
      activeTab === "transactions" ? fetchTransactions({ force: true }) : Promise.resolve(),
    ]);
    showToast("Seluruh data admin berhasil disinkronkan.", "success");
  };

  // Toggle Show/Hide Leaderboard Publik (1 Klik + Optimistic UI)
  const handleToggleLeaderboardVisibility = async () => {
    if (!overview || togglingVisibility) return;
    const nextVisible = !overview.settings.leaderboardVisible;

    // Optimistic UI update
    const prevOverview = overview;
    setOverview({
      ...overview,
      settings: { ...overview.settings, leaderboardVisible: nextVisible },
      kpis: { ...overview.kpis, leaderboardVisible: nextVisible },
    });

    setTogglingVisibility(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaderboardVisible: nextVisible }),
      });
      const json = (await res.json()) as { ok?: boolean; data?: EventSettings; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal mengubah visibilitas klasemen.");
      }
      showToast(
        nextVisible
          ? "Leaderboard publik kini DITAMPILKAN."
          : "Leaderboard publik kini DISEMBUNYIKAN dari server (anti-intip).",
        "success"
      );
    } catch (err) {
      setOverview(prevOverview);
      showToast(err instanceof Error ? err.message : "Gagal mengubah pengaturan.", "error");
    } finally {
      setTogglingVisibility(false);
    }
  };

  // Update Status Transaksi (Approve / Reject / Pending) + Invalidasi Cache + Optimistic UI
  const handleUpdateTransactionStatus = async (
    kodeTransaksi: string,
    newStatus: TransactionStatus,
    catatanAdmin: string
  ) => {
    setProcessingCode(kodeTransaksi);
    try {
      const res = await fetch("/api/admin/transactions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kodeTransaksi, status: newStatus, catatanAdmin }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal memperbarui status transaksi.");
      }

      // Optimistic UI update pada daftar yang sedang tampil + invalidate cache memori
      txCacheRef.current.clear();
      setTxData((prev) => {
        if (!prev) return prev;
        const updatedItems = prev.items
          .map((item) =>
            item.kodeTransaksi === kodeTransaksi
              ? { ...item, status: newStatus, catatanAdmin }
              : item
          )
          .filter((item) => (txStatus === "ALL" ? true : item.status === txStatus));
        return { ...prev, items: updatedItems };
      });

      showToast(
        newStatus === "APPROVED"
          ? `Transaksi ${kodeTransaksi} DISETUJUI! Suara langsung masuk klasemen.`
          : newStatus === "REJECTED"
            ? `Transaksi ${kodeTransaksi} DITOLAK.`
            : `Transaksi ${kodeTransaksi} dikembalikan ke Menunggu.`,
        "success"
      );

      // Sinkronkan ulang KPI & klasemen di latar belakang
      await Promise.all([fetchOverview(), fetchTransactions({ force: true })]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memproses transaksi.", "error");
    } finally {
      setProcessingCode(null);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-[#B3A899]">
          <Loader2 className="h-5 w-5 animate-spin text-[#D4AF37]" />
          <span>Memeriksa sesi panitia...</span>
        </div>
      </div>
    );
  }

  /* LOGIN GATE (/admin) */
  if (!authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <div className="editorial-card w-full max-w-md rounded-3xl p-7 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E8C96D]">
              <Lock className="h-6 w-6" />
            </div>
            <span className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
              Control Room
            </span>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#F7F3EB]">
              Admin Vination 5
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#B3A899]">
              Masukkan password panitia untuk mengakses verifikasi bukti bayar, klasemen asli real-time, dan pengaturan event.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
                Password Panitia
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password..."
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] py-3 pr-11 pl-4 text-sm text-[#F7F3EB] placeholder:text-[#B3A899]/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#B3A899] hover:text-[#F7F3EB]"
                  aria-label="Tampilkan atau sembunyikan password"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="rounded-xl border border-[#B91C1C]/45 bg-[#B91C1C]/15 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B91C1C] py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#DC2626] disabled:opacity-50"
            >
              {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              <span>{loggingIn ? "Memverifikasi..." : "Masuk ke Panel Admin"}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <Link href="/" className="text-xs text-[#B3A899] hover:text-[#E8C96D]">
              ← Kembali ke Halaman Voting Publik
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    {
      key: "transactions",
      label: "Verifikasi",
      icon: CheckSquare,
      badge: overview?.kpis.pendingCount || 0,
    },
    { key: "leaderboard", label: "Klasemen Asli", icon: Trophy },
    { key: "catalog", label: "Kandidat & Kategori", icon: FolderKanban },
    { key: "settings", label: "Pengaturan Event", icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Admin Sticky Topbar + Mobile Overflow Menu */}
      <header className="sticky top-0 z-50 border-b border-[#D4AF37]/20 bg-[#0B0A09]/92 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#1A1611]">
              <Award className="h-5 w-5 text-[#E8C96D]" />
            </div>
            <div>
              <span className="font-display block text-base font-bold text-[#F7F3EB] sm:text-lg leading-none">
                {overview?.settings.eventName || "Vination 5"} — Admin
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                Broadcast Control Room
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={loadingOverview || loadingTx}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#E8C96D] ${
                  loadingOverview || loadingTx ? "animate-spin" : ""
                }`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              href="/"
              target="_blank"
              className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 md:inline-flex"
            >
              <span>Lihat Publik</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#B3A899]" />
            </Link>

            <a
              href="/api/admin/export?type=transactions"
              className="hidden items-center gap-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/20 md:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden items-center gap-1.5 rounded-lg border border-[#B91C1C]/40 bg-[#B91C1C]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#B91C1C] hover:text-white md:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex rounded-lg border border-white/15 bg-white/5 p-2 text-[#F7F3EB] md:hidden"
              aria-label="Menu admin lainnya"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Overflow Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#D4AF37]/15 bg-[#12100E] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2">
              <Link
                href="/"
                target="_blank"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-[#F7F3EB]"
              >
                <span>Buka Halaman Voting Publik</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#E8C96D]" />
              </Link>
              <a
                href="/api/admin/export?type=transactions"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3.5 py-2.5 text-xs font-semibold text-[#E8C96D]"
              >
                <span>Download Rekap Transaksi (.csv)</span>
                <Download className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center justify-between rounded-xl border border-[#B91C1C]/40 bg-[#B91C1C]/15 px-3.5 py-2.5 text-xs font-semibold text-[#FCA5A5]"
              >
                <span>Keluar dari Panel Admin</span>
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {configError ? (
          <div className="editorial-card mx-auto max-w-2xl rounded-2xl p-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-xs font-semibold text-[#E8C96D]">
              <ShieldAlert className="h-4 w-4" />
              <span>Konfigurasi Google Apps Script Diperlukan</span>
            </div>
            <p className="mt-3 text-sm text-[#B3A899]">{configError}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* 4 KPI RINGKASAN — Grid 2x2 di HP, 4 Kolom di Desktop (Anti-Tumpuk Vertikal!) */}
            <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <div className="editorial-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#B3A899]">
                    Dana Terverifikasi
                  </span>
                  <Wallet className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                </div>
                <p className="font-mono-tabular mt-2.5 text-lg font-bold text-[#E8C96D] sm:text-2xl break-words">
                  {overview ? formatRupiah(overview.kpis.totalFundsApproved) : "..."}
                </p>
                <p className="mt-1 text-[11px] text-[#B3A899]">
                  {overview ? `${overview.kpis.approvedCount} transaksi sah` : "Memuat..."}
                </p>
              </div>

              <div className="editorial-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#B3A899]">
                    Total Suara Sah
                  </span>
                  <Users className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                </div>
                <p className="font-mono-tabular mt-2.5 text-lg font-bold text-[#F7F3EB] sm:text-2xl">
                  {overview ? formatNumber(overview.kpis.totalVotesApproved) : "..."}
                </p>
                <p className="mt-1 text-[11px] text-[#B3A899]">
                  {overview ? `${overview.kpis.totalCandidates} kandidat terdaftar` : "Memuat..."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("transactions");
                  setTxStatus("PENDING");
                  setTxPage(1);
                }}
                className={`editorial-card rounded-2xl p-4 text-left sm:p-5 ${
                  overview && overview.kpis.pendingCount > 0
                    ? "border-[#DC2626]/55 bg-gradient-to-b from-[#2A1313]/90 to-[#160D0D]/95"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#B3A899]">
                    Perlu Verifikasi
                  </span>
                  <Clock
                    className={`h-4 w-4 shrink-0 ${
                      overview && overview.kpis.pendingCount > 0
                        ? "text-[#F87171]"
                        : "text-[#D4AF37]"
                    }`}
                  />
                </div>
                <p className="font-mono-tabular mt-2.5 text-lg font-bold text-[#F7F3EB] sm:text-2xl">
                  {overview ? formatNumber(overview.kpis.pendingCount) : "..."}
                </p>
                <p className="mt-1 text-[11px] text-[#FCA5A5]">
                  {overview && overview.kpis.pendingCount > 0
                    ? "Klik untuk verifikasi sekarang"
                    : "Semua antrean beres"}
                </p>
              </button>

              <div className="editorial-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#B3A899]">
                    Status Siaran
                  </span>
                  <Activity className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                </div>
                <div className="mt-2.5 flex flex-col gap-1.5">
                  <span
                    className={`inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      overview?.kpis.votingOpen
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-[#B91C1C]/20 text-[#FCA5A5]"
                    }`}
                  >
                    Voting: {overview ? (overview.kpis.votingOpen ? "BUKA" : "TUTUP") : "..."}
                  </span>
                  <span
                    className={`inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      overview?.kpis.leaderboardVisible
                        ? "bg-[#D4AF37]/15 text-[#E8C96D]"
                        : "bg-white/10 text-[#B3A899]"
                    }`}
                  >
                    Skor Publik:{" "}
                    {overview ? (overview.kpis.leaderboardVisible ? "TAMPIL" : "HIDDEN") : "..."}
                  </span>
                </div>
              </div>
            </section>

            {/* Navigasi Tab Admin (Perpindahan 0 Detik dengan In-Memory Cache) */}
            <nav className="flex gap-2 overflow-x-auto pb-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold sm:text-sm ${
                      active
                        ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09] shadow-lg"
                        : "border-white/10 bg-[#141210] text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`font-mono-tabular rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? "bg-[#B91C1C] text-white" : "bg-[#B91C1C] text-white"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Konten Tab Aktif */}
            {!overview && loadingOverview ? (
              <div className="editorial-card flex items-center justify-center rounded-2xl py-20 text-sm text-[#B3A899]">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#D4AF37]" />
                <span>Memuat panel kendali Vination 5...</span>
              </div>
            ) : overview ? (
              <>
                {activeTab === "transactions" && (
                  <TransactionsTab
                    data={txData}
                    categories={overview.categories}
                    loading={loadingTx}
                    statusFilter={txStatus}
                    categoryFilter={txCategory}
                    searchInput={txSearchInput}
                    processingCode={processingCode}
                    onStatusFilterChange={(st) => {
                      setTxStatus(st);
                      setTxPage(1);
                    }}
                    onCategoryFilterChange={(cat) => {
                      setTxCategory(cat);
                      setTxPage(1);
                    }}
                    onSearchInputChange={setTxSearchInput}
                    onSearchSubmit={(e) => {
                      e.preventDefault();
                      setTxAppliedSearch(txSearchInput.trim());
                      setTxPage(1);
                    }}
                    onPageChange={(p) => setTxPage(p)}
                    onUpdateStatus={handleUpdateTransactionStatus}
                    onPreviewProof={(url, title, subtitle) => setLightbox({ url, title, subtitle })}
                  />
                )}

                {activeTab === "leaderboard" && (
                  <LeaderboardTab
                    sections={overview.leaderboard}
                    leaderboardVisible={overview.settings.leaderboardVisible}
                    togglingVisibility={togglingVisibility}
                    onToggleVisibility={handleToggleLeaderboardVisibility}
                  />
                )}

                {activeTab === "catalog" && (
                  <CatalogTab
                    categories={overview.categories}
                    candidates={overview.candidates}
                    onRefreshAfterMutation={async () => {
                      txCacheRef.current.clear();
                      await fetchOverview();
                    }}
                    onPreviewImage={(url, title) => setLightbox({ url, title })}
                    onPreviewVideo={(url, title, subtitle) => setVideoPreview({ url, title, subtitle })}
                  />
                )}

                {activeTab === "settings" && (
                  <SettingsTab
                    settings={overview.settings}
                    onSaved={(updated) => {
                      setOverview((prev) =>
                        prev
                          ? {
                              ...prev,
                              settings: updated,
                              kpis: {
                                ...prev.kpis,
                                votingOpen: updated.votingOpen && !(updated.deadlinePassed ?? false),
                                votingOpenManual: updated.votingOpen,
                                leaderboardVisible: updated.leaderboardVisible,
                              },
                            }
                          : prev
                      );
                      void fetchOverview();
                    }}
                  />
                )}
              </>
            ) : null}
          </div>
        )}
      </main>

      <LightboxModal
        imageUrl={lightbox?.url || null}
        title={lightbox?.title}
        subtitle={lightbox?.subtitle}
        onClose={() => setLightbox(null)}
      />

      <VideoModal
        videoUrl={videoPreview?.url || null}
        title={videoPreview?.title}
        subtitle={videoPreview?.subtitle}
        onClose={() => setVideoPreview(null)}
      />
    </div>
  );
}
