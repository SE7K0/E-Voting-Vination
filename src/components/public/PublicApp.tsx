"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  Maximize2,
  Menu,
  Play,
  Receipt,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Square,
  Trophy,
  Tv,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import type {
  PublicCandidate,
  PublicDataResponse,
  ReceiptData,
  SupportWallItem,
  SupportWallResponse,
} from "@/lib/types";
import { formatNumber, formatRupiah, normalizeImageUrl, parseVideoSource } from "@/lib/format";
import { useToast } from "@/components/ui/ToastProvider";
import { LightboxModal } from "@/components/ui/LightboxModal";
import { VideoModal } from "@/components/ui/VideoModal";
import { CountdownTimer } from "@/components/public/CountdownTimer";
import { VoteModal } from "@/components/public/VoteModal";

export function PublicApp() {
  const { showToast } = useToast();

  // State utama dari backend
  const [data, setData] = useState<PublicDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filter & pagination kandidat (murni backend)
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  // Tab kategori untuk Live Leaderboard
  const [leaderboardTab, setLeaderboardTab] = useState<string>("");

  // Wall of Support (lazy loading backend)
  const [supportItems, setSupportItems] = useState<SupportWallItem[]>([]);
  const [supportPage, setSupportPage] = useState(1);
  const [supportHasMore, setSupportHasMore] = useState(false);
  const [loadingSupport, setLoadingSupport] = useState(false);

  // Cek Struk Transaksi
  const [receiptCodeInput, setReceiptCodeInput] = useState("");
  const [checkingReceipt, setCheckingReceipt] = useState(false);
  const [receiptResult, setReceiptResult] = useState<ReceiptData | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  // Modals, Inline Video Player & Mobile Menu
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [votingCandidate, setVotingCandidate] = useState<PublicCandidate | null>(null);
  const [lightboxState, setLightboxState] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [videoState, setVideoState] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [playingCandidateId, setPlayingCandidateId] = useState<string | null>(null);
  const [inlineVideoLoaded, setInlineVideoLoaded] = useState(false);

  // Client-side memory cache untuk perpindahan filter cepat tanpa tunggu berulang
  const publicCacheRef = useRef<Map<string, PublicDataResponse>>(new Map());

  const fetchPublicData = useCallback(
    async (opts?: { category?: string; search?: string; pageNum?: number; force?: boolean }) => {
      const cat = opts?.category ?? selectedCategory;
      const q = opts?.search ?? appliedSearch;
      const p = opts?.pageNum ?? page;
      const key = `${cat}|${q}|${p}`;

      if (!opts?.force && publicCacheRef.current.has(key)) {
        const cached = publicCacheRef.current.get(key)!;
        setData(cached);
        setLoading(false);
        return;
      }

      setLoading(true);
      setFetchError(null);
      try {
        const params = new URLSearchParams({
          categoryId: cat,
          search: q,
          page: String(p),
          limit: "9",
        });
        if (opts?.force) params.set("nocache", "1");

        const res = await fetch(`/api/public?${params.toString()}`, { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          code?: string;
          data?: PublicDataResponse;
          error?: string;
        };

        if (json.code === "GAS_NOT_CONFIGURED") {
          setConfigError(json.error || "Backend Google Apps Script belum terhubung.");
          setData(null);
          return;
        }
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.error || "Gagal memuat data e-voting.");
        }

        setConfigError(null);
        publicCacheRef.current.set(key, json.data);
        setData(json.data);

        if (json.data.leaderboard.length > 0) {
          setLeaderboardTab((prev) =>
            prev && json.data!.leaderboard.some((s) => s.kategoriId === prev)
              ? prev
              : json.data!.leaderboard[0].kategoriId
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Gagal memuat data server.";
        setFetchError(msg);
      } finally {
        setLoading(false);
      }
    },
    [selectedCategory, appliedSearch, page]
  );

  const fetchSupportWall = useCallback(
    async (nextPage: number, append: boolean, force?: boolean) => {
      setLoadingSupport(true);
      try {
        const params = new URLSearchParams({ page: String(nextPage), limit: "6" });
        if (force) params.set("nocache", "1");
        const res = await fetch(`/api/public/support?${params.toString()}`, { cache: "no-store" });
        const json = (await res.json()) as { ok?: boolean; data?: SupportWallResponse };
        if (res.ok && json.ok && json.data) {
          setSupportItems((prev) => (append ? [...prev, ...json.data!.items] : json.data!.items));
          setSupportPage(json.data.pagination.page);
          setSupportHasMore(Boolean(json.data.pagination.hasMore));
        }
      } finally {
        setLoadingSupport(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchPublicData();
  }, [fetchPublicData]);

  useEffect(() => {
    if (!configError) {
      void fetchSupportWall(1, false);
    }
  }, [configError, fetchSupportWall]);

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setPlayingCandidateId(null);
    setPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPlayingCandidateId(null);
    setPage(1);
  };

  const handleStartInlineVideo = (candidateId: string) => {
    setInlineVideoLoaded(false);
    setPlayingCandidateId(candidateId);
  };

  const handleManualRefresh = async () => {
    publicCacheRef.current.clear();
    await Promise.all([
      fetchPublicData({ force: true }),
      fetchSupportWall(1, false, true),
    ]);
    showToast("Data terbaru berhasil disinkronkan.", "success");
  };

  const handleCheckReceipt = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = receiptCodeInput.trim().toUpperCase();
    if (!code) {
      showToast("Masukkan kode transaksi terlebih dahulu.", "info");
      return;
    }

    setCheckingReceipt(true);
    setReceiptError(null);
    setReceiptResult(null);
    try {
      const res = await fetch(`/api/public/receipt?code=${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { ok?: boolean; data?: ReceiptData; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Kode transaksi tidak ditemukan.");
      }
      setReceiptResult(json.data);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : "Gagal memeriksa kode transaksi.");
    } finally {
      setCheckingReceipt(false);
    }
  };

  const handleCountdownExpired = useCallback(() => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            settings: {
              ...prev.settings,
              votingOpen: false,
              deadlinePassed: true,
            },
          }
        : prev
    );
  }, []);

  const settings = data?.settings;
  const activeLeaderboardSection =
    data?.leaderboard.find((s) => s.kategoriId === leaderboardTab) || data?.leaderboard[0] || null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Editorial Broadcast Navbar */}
      <header className="sticky top-0 z-50 border-b border-[#D4AF37]/20 bg-[#0B0A09]/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <a href="#" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#231D15] to-[#120F0C] shadow-inner">
              <Award className="h-5 w-5 text-[#E8C96D]" />
            </div>
            <div>
              <span className="font-display block text-lg font-bold tracking-tight text-[#F7F3EB] leading-none">
                {settings?.eventName || "Vination 5"}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#D4AF37]">
                Official E-Voting
              </span>
            </div>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex">
            <a
              href="#klasemen"
              className="rounded-lg px-3 py-2 text-xs font-medium text-[#B3A899] hover:bg-white/5 hover:text-[#F7F3EB]"
            >
              Klasemen
            </a>
            <a
              href="#karya"
              className="rounded-lg px-3 py-2 text-xs font-medium text-[#B3A899] hover:bg-white/5 hover:text-[#F7F3EB]"
            >
              Karya & Vote
            </a>
            <a
              href="#dukungan"
              className="rounded-lg px-3 py-2 text-xs font-medium text-[#B3A899] hover:bg-white/5 hover:text-[#F7F3EB]"
            >
              Wall of Support
            </a>
            <a
              href="#cek-struk"
              className="rounded-lg px-3 py-2 text-xs font-medium text-[#B3A899] hover:bg-white/5 hover:text-[#F7F3EB]"
            >
              Cek Struk
            </a>
          </nav>

          {/* Right Actions + Mobile Overflow Menu Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 hover:bg-white/10 disabled:opacity-50"
              title="Sinkronkan data terbaru"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#E8C96D] ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              href="/admin"
              className="hidden rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/20 md:inline-flex"
            >
              Panel Admin
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 p-2 text-[#F7F3EB] hover:border-[#D4AF37]/40 md:hidden"
              aria-label="Menu navigasi lainnya"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Overflow Dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-[#D4AF37]/15 bg-[#12100E] px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <a
                href="#klasemen"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center text-xs font-medium text-[#F7F3EB]"
              >
                Live Klasemen
              </a>
              <a
                href="#karya"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center text-xs font-medium text-[#F7F3EB]"
              >
                Karya & Vote
              </a>
              <a
                href="#dukungan"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center text-xs font-medium text-[#F7F3EB]"
              >
                Wall of Support
              </a>
              <a
                href="#cek-struk"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center text-xs font-medium text-[#F7F3EB]"
              >
                Cek Struk
              </a>
            </div>
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-2.5 text-xs font-semibold text-[#E8C96D]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Masuk Panel Admin</span>
            </Link>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {/* Konfigurasi Backend Belum Siap (Tanpa Dummy Hardcoded) */}
        {configError ? (
          <section className="editorial-card mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-xs font-semibold text-[#E8C96D]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Menunggu Koneksi Backend Google Apps Script</span>
            </div>
            <h1 className="font-display mt-4 text-2xl font-bold text-[#F7F3EB] sm:text-3xl">
              Hubungkan Vination 5 ke Google Sheets
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#B3A899]">{configError}</p>

            <ol className="mt-5 space-y-2.5 rounded-xl border border-white/10 bg-[#0B0A09] p-4 text-xs leading-relaxed text-[#F7F3EB] sm:text-sm">
              <li>
                <span className="font-mono-tabular font-bold text-[#E8C96D]">1.</span> Buat Google Sheets baru, buka{" "}
                <strong>Extensions → Apps Script</strong>, lalu tempel file <code className="text-[#E8C96D]">gas/setup.gs</code> dan{" "}
                <code className="text-[#E8C96D]">gas/code.gs</code>.
              </li>
              <li>
                <span className="font-mono-tabular font-bold text-[#E8C96D]">2.</span> Jalankan fungsi{" "}
                <code className="text-[#E8C96D]">setupVination5</code> sekali, lalu klik <strong>Deploy → New Deployment → Web App</strong>{" "}
                (akses: <em>Anyone</em>).
              </li>
              <li>
                <span className="font-mono-tabular font-bold text-[#E8C96D]">3.</span> Salin URL Web App dan nilai{" "}
                <code className="text-[#E8C96D]">GAS_SHARED_SECRET</code> ke file <code className="text-[#E8C96D]">.env.local</code> atau{" "}
                <strong>Vercel Environment Variables</strong>, lalu muat ulang halaman.
              </li>
            </ol>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleManualRefresh}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#0B0A09] hover:bg-[#E8C96D]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Cek Koneksi Lagi</span>
              </button>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-[#F7F3EB] hover:bg-white/10"
              >
                <span>Buka /admin</span>
              </Link>
            </div>
          </section>
        ) : fetchError && !data ? (
          <section className="editorial-card mx-auto max-w-xl rounded-2xl p-6 text-center">
            <XCircle className="mx-auto h-10 w-10 text-[#F87171]" />
            <h2 className="font-display mt-3 text-xl font-semibold text-[#F7F3EB]">
              Gagal Memuat Data E-Voting
            </h2>
            <p className="mt-2 text-sm text-[#B3A899]">{fetchError}</p>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DC2626]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Coba Muat Ulang</span>
            </button>
          </section>
        ) : (
          <div className="space-y-12">
            {/* HERO EDITORIAL BANNER */}
            <section className="editorial-card relative overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-11">
              <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#B91C1C]/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#D4AF37]/12 blur-3xl" />

              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  {/* Live Status Pill */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {settings ? (
                      settings.votingOpen ? (
                        <span className="inline-flex items-center gap-2 rounded-full border border-[#DC2626]/50 bg-[#B91C1C]/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#FCA5A5]">
                          <span className="live-dot h-2 w-2 rounded-full bg-[#EF4444]" />
                          <span>Live Voting Dibuka</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#B3A899]">
                          <Lock className="h-3 w-3" />
                          <span>Voting Ditutup</span>
                        </span>
                      )
                    ) : (
                      <span className="inline-flex h-6 w-36 animate-pulse rounded-full bg-white/10" />
                    )}

                    {settings && (
                      <span className="font-mono-tabular inline-flex items-center rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-semibold text-[#E8C96D]">
                        1 Suara = {formatRupiah(settings.pricePerVote)}
                      </span>
                    )}
                  </div>

                  <h1 className="font-display mt-4 text-3xl font-bold tracking-tight text-[#F7F3EB] sm:text-5xl">
                    {settings?.eventName || "Vination 5"}
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-[#B3A899] sm:text-base">
                    {settings?.eventSubtitle ||
                      "Berikan dukungan suara terbaik Anda untuk menentukan Juara Favorit kategori Fotografi dan News Presenter."}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href="#karya"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#DC2626]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Jelajahi Karya & Vote</span>
                    </a>
                    <a
                      href="#cek-struk"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-5 py-3 text-sm font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/20"
                    >
                      <Receipt className="h-4 w-4" />
                      <span>Cek Struk Transaksi</span>
                    </a>
                  </div>
                </div>

                {/* Countdown & Summary Right Block */}
                <div className="flex flex-col items-start gap-3 lg:items-end">
                  {settings?.deadlineIso && (
                    <CountdownTimer
                      deadlineIso={settings.deadlineIso}
                      serverTimeIso={data?.serverTimeIso}
                      onExpired={handleCountdownExpired}
                    />
                  )}
                  {data && (
                    <div className="grid grid-cols-2 gap-2.5 text-left">
                      <div className="rounded-xl border border-white/10 bg-[#0B0A09]/80 px-3.5 py-2.5">
                        <span className="block text-[10px] uppercase tracking-wider text-[#B3A899]">
                          Kategori Aktif
                        </span>
                        <span className="font-mono-tabular text-base font-bold text-[#F7F3EB]">
                          {data.categories.length}
                        </span>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#0B0A09]/80 px-3.5 py-2.5">
                        <span className="block text-[10px] uppercase tracking-wider text-[#B3A899]">
                          Total Suara Sah
                        </span>
                        <span className="font-mono-tabular text-base font-bold text-[#E8C96D]">
                          {data.leaderboardVisible && data.totalVotesPublic !== null
                            ? formatNumber(data.totalVotesPublic)
                            : "Dirahasiakan"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* LIVE LEADERBOARD (Dengan Masking Backend) */}
            <section id="klasemen" className="scroll-mt-24">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
                    Papan Klasemen Resmi
                  </span>
                  <h2 className="font-display mt-1 text-2xl font-bold text-[#F7F3EB] sm:text-3xl">
                    Live Leaderboard
                  </h2>
                </div>

                {data?.leaderboardVisible && data.leaderboard.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {data.leaderboard.map((sec) => {
                      const active = sec.kategoriId === activeLeaderboardSection?.kategoriId;
                      return (
                        <button
                          key={sec.kategoriId}
                          type="button"
                          onClick={() => setLeaderboardTab(sec.kategoriId)}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                            active
                              ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                              : "border-white/10 bg-[#141210] text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB]"
                          }`}
                        >
                          {sec.kategoriNama}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {loading && !data ? (
                <div className="editorial-card flex items-center justify-center rounded-2xl py-14 text-sm text-[#B3A899]">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#D4AF37]" />
                  <span>Memuat papan klasemen...</span>
                </div>
              ) : data && !data.leaderboardVisible ? (
                /* Layar Klasemen Disembunyikan — Skor Tidak Dikirim Dari Server */
                <div className="editorial-card relative overflow-hidden rounded-2xl px-6 py-10 text-center sm:py-12">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#E8C96D]">
                    <EyeOff className="h-7 w-7" />
                  </div>
                  <h3 className="font-display mt-4 text-xl font-bold text-[#F7F3EB] sm:text-2xl">
                    Skor & Peringkat Sementara Disembunyikan Panitia
                  </h3>
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#B3A899]">
                    Untuk menjaga kejutan menuju pengumuman Juara Favorit <strong>{settings?.eventName}</strong>, angka perolehan suara sedang dikunci di server. Anda tetap dapat memberikan dukungan dan memantau status struk transaksi secara transparan.
                  </p>
                </div>
              ) : activeLeaderboardSection && activeLeaderboardSection.entries.length > 0 ? (
                <div className="space-y-4">
                  {/* Podium Top 3 Grid */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {activeLeaderboardSection.entries.slice(0, 3).map((entry) => {
                      const isFirst = entry.rank === 1;
                      const badgeStyle =
                        entry.rank === 1
                          ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                          : entry.rank === 2
                            ? "border-slate-300/60 bg-slate-200/15 text-slate-200"
                            : "border-amber-600/60 bg-amber-700/20 text-amber-300";

                      return (
                        <div
                          key={entry.id}
                          className={`editorial-card relative flex flex-col justify-between rounded-2xl p-5 ${
                            isFirst ? "ring-1 ring-[#D4AF37]/45" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span
                              className={`font-mono-tabular inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${badgeStyle}`}
                            >
                              <Trophy className="h-3.5 w-3.5" />
                              <span>#{entry.rank}</span>
                            </span>
                            <span className="font-mono-tabular text-xs text-[#B3A899]">
                              No. {entry.nomorUrut}
                            </span>
                          </div>

                          <div className="mt-4 flex items-center gap-3.5">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#D4AF37]/25 bg-[#0B0A09]">
                              {entry.fotoUrl ? (
                                <img
                                  src={normalizeImageUrl(entry.fotoUrl)}
                                  alt={entry.nama}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center font-mono-tabular text-xs text-[#E8C96D]">
                                  #{entry.nomorUrut}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-lg font-semibold text-[#F7F3EB]">
                                {entry.nama}
                              </h3>
                              <p className="text-xs text-[#B3A899]">{entry.judulKarya || entry.asal}</p>
                            </div>
                          </div>

                          <div className="mt-4">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-mono-tabular text-xl font-bold text-[#E8C96D]">
                                {formatNumber(entry.totalVotes)}{" "}
                                <span className="text-xs font-normal text-[#B3A899]">suara</span>
                              </span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#F7F3EB]">
                                {entry.percentage.toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                style={{ width: `${Math.min(100, Math.max(3, entry.percentage))}%` }}
                                className={`h-full rounded-full ${
                                  isFirst
                                    ? "bg-gradient-to-r from-[#D4AF37] to-[#E8C96D]"
                                    : "bg-gradient-to-r from-[#B91C1C] to-[#DC2626]"
                                }`}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Sisa Peringkat (jika > 3 kandidat) */}
                  {activeLeaderboardSection.entries.length > 3 && (
                    <div className="editorial-card overflow-hidden rounded-2xl">
                      <div className="divide-y divide-white/5">
                        {activeLeaderboardSection.entries.slice(3).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.02]"
                          >
                            <div className="flex items-center gap-3.5">
                              <span className="font-mono-tabular w-7 text-sm font-bold text-[#B3A899]">
                                #{entry.rank}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-[#F7F3EB]">
                                  {entry.nama}{" "}
                                  <span className="font-mono-tabular ml-1 text-xs font-normal text-[#B3A899]">
                                    (No. {entry.nomorUrut})
                                  </span>
                                </p>
                                <p className="text-xs text-[#B3A899]">{entry.judulKarya || entry.asal}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="font-mono-tabular text-sm font-bold text-[#E8C96D]">
                                {formatNumber(entry.totalVotes)} suara
                              </span>
                              <span className="font-mono-tabular w-12 text-right text-xs text-[#B3A899]">
                                {entry.percentage.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="editorial-card rounded-2xl px-6 py-8 text-center text-sm text-[#B3A899]">
                  Belum ada kandidat aktif pada kategori ini.
                </div>
              )}
            </section>

            <div className="gold-rule" />

            {/* GALERI KANDIDAT & KARYA */}
            <section id="karya" className="scroll-mt-24">
              <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
                    Eksibisi Finalis
                  </span>
                  <h2 className="font-display mt-1 text-2xl font-bold text-[#F7F3EB] sm:text-3xl">
                    Karya & Kandidat Juara Favorit
                  </h2>
                </div>

                {/* Search Backend */}
                <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 lg:w-80">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#B3A899]" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Cari nama, nomor, atau karya..."
                      className="w-full rounded-xl border border-white/15 bg-[#141210] py-2.5 pr-3.5 pl-10 text-sm text-[#F7F3EB] placeholder:text-[#B3A899]/60"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-4 py-2.5 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/25"
                  >
                    Cari
                  </button>
                </form>
              </div>

              {/* Filter Kategori Tabs */}
              {data && (
                <div className="mb-6 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCategoryChange("ALL")}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold sm:text-sm ${
                      selectedCategory === "ALL"
                        ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                        : "border-white/10 bg-[#141210] text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB]"
                    }`}
                  >
                    Semua Kategori
                  </button>
                  {data.categories.map((cat) => {
                    const active = selectedCategory === cat.id;
                    const Icon = cat.tipeMedia === "video" ? Tv : Camera;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryChange(cat.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold sm:text-sm ${
                          active
                            ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                            : "border-white/10 bg-[#141210] text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{cat.nama}</span>
                      </button>
                    );
                  })}
                  {appliedSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setAppliedSearch("");
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#B91C1C]/40 bg-[#B91C1C]/15 px-3 py-2 text-xs text-[#FCA5A5] hover:bg-[#B91C1C]/25"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reset &ldquo;{appliedSearch}&rdquo;</span>
                    </button>
                  )}
                </div>
              )}

              {/* Grid Kandidat */}
              {loading && !data ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((s) => (
                    <div key={s} className="editorial-card h-96 animate-pulse rounded-2xl p-4" />
                  ))}
                </div>
              ) : data && data.candidates.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {data.candidates.map((cand) => {
                      const parsedVideo = parseVideoSource(cand.videoUrl);
                      const imgSrc = normalizeImageUrl(cand.fotoUrl) || parsedVideo?.thumbnailUrl || "";
                      const isPhotoCategory = cand.tipeMedia === "photo" || cand.tipeMedia === "both";
                      const isVideoPrimary =
                        Boolean(parsedVideo?.canPlayInline) &&
                        (cand.tipeMedia === "video" || !cand.fotoUrl);
                      const isPlayingInline = Boolean(
                        parsedVideo?.canPlayInline && playingCandidateId === cand.id
                      );

                      return (
                        <article
                          key={cand.id}
                          className="editorial-card editorial-card-hover flex flex-col overflow-hidden rounded-2xl"
                        >
                          {/* Media Frame: Inline Video Player (News Presenter / GDrive) ATAU Lightbox Zoom (Fotografi) */}
                          <div
                            className={`group relative w-full overflow-hidden bg-[#0E0C0A] ${
                              isPlayingInline || isVideoPrimary ? "aspect-video" : "aspect-[4/3]"
                            }`}
                          >
                            {isPlayingInline && parsedVideo ? (
                              <div className="relative h-full w-full bg-black">
                                {parsedVideo.directVideoUrl ? (
                                  <video
                                    src={parsedVideo.directVideoUrl}
                                    controls
                                    autoPlay
                                    playsInline
                                    className="h-full w-full"
                                  />
                                ) : parsedVideo.embedUrl ? (
                                  <>
                                    {!inlineVideoLoaded && (
                                      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0B0A09] text-xs text-[#B3A899]">
                                        <Loader2 className="h-5 w-5 animate-spin text-[#D4AF37]" />
                                        <span>Memuat video {parsedVideo.label}...</span>
                                      </div>
                                    )}
                                    <iframe
                                      src={parsedVideo.embedUrl}
                                      title={cand.judulKarya || cand.nama}
                                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                                      allowFullScreen
                                      referrerPolicy="no-referrer"
                                      onLoad={() => setInlineVideoLoaded(true)}
                                      className="h-full w-full border-0"
                                    />
                                  </>
                                ) : null}

                                {/* Floating Top-Right Mini Controls */}
                                <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPlayingCandidateId(null);
                                      setVideoState({
                                        url: cand.videoUrl,
                                        title: cand.judulKarya || cand.nama,
                                        subtitle: `No. ${cand.nomorUrut} — ${cand.nama} (${parsedVideo.label})`,
                                      });
                                    }}
                                    className="rounded-lg border border-[#D4AF37]/45 bg-[#0B0A09]/90 p-1.5 text-[#E8C96D] backdrop-blur-sm hover:bg-[#D4AF37] hover:text-[#0B0A09]"
                                    title="Buka di layar besar"
                                    aria-label="Buka video di layar besar"
                                  >
                                    <Maximize2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPlayingCandidateId(null)}
                                    className="rounded-lg border border-[#B91C1C]/50 bg-[#0B0A09]/90 p-1.5 text-[#FCA5A5] backdrop-blur-sm hover:bg-[#B91C1C] hover:text-white"
                                    title="Hentikan pemutar inline"
                                    aria-label="Hentikan video"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : isVideoPrimary && parsedVideo ? (
                              /* News Presenter / Video Card Cover -> Klik Langsung Play Inline! */
                              <button
                                type="button"
                                onClick={() => handleStartInlineVideo(cand.id)}
                                className="relative block h-full w-full cursor-pointer text-left"
                                title={`Klik untuk memutar video ${parsedVideo.label} langsung di kartu`}
                              >
                                {imgSrc ? (
                                  <img
                                    src={imgSrc}
                                    alt={cand.judulKarya || cand.nama}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                  />
                                ) : (
                                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1C1712] to-[#0B0A09]">
                                    <Tv className="h-9 w-9 text-[#D4AF37]/45" />
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/90 via-[#0B0A09]/35 to-black/30" />

                                {/* Center Play CTA */}
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E8C96D]/60 bg-[#B91C1C]/90 text-white shadow-2xl transition-transform duration-200 group-hover:scale-110 group-hover:bg-[#DC2626]">
                                    <Play className="ml-0.5 h-6 w-6 fill-current" />
                                  </span>
                                </div>

                                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#0B0A09]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#E8C96D] backdrop-blur-sm group-hover:bg-[#D4AF37] group-hover:text-[#0B0A09]">
                                  <Play className="h-3 w-3 fill-current" />
                                  <span>Putar Langsung ({parsedVideo.label})</span>
                                </span>
                              </button>
                            ) : imgSrc ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPlayingCandidateId(null);
                                  setLightboxState({
                                    url: imgSrc,
                                    title: cand.judulKarya || cand.nama,
                                    subtitle: `No. ${cand.nomorUrut} — ${cand.nama} (${cand.kategoriNama})`,
                                  });
                                }}
                                className="block h-full w-full cursor-zoom-in text-left"
                                title="Klik untuk melihat foto karya ukuran penuh tanpa terpotong"
                              >
                                <img
                                  src={imgSrc}
                                  alt={cand.judulKarya || cand.nama}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/85 via-transparent to-black/30" />
                                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#0B0A09]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#E8C96D] backdrop-blur-sm group-hover:bg-[#D4AF37] group-hover:text-[#0B0A09]">
                                  <ZoomIn className="h-3.5 w-3.5" />
                                  <span>{isPhotoCategory ? "Zoom Karya Penuh" : "Lihat Foto"}</span>
                                </span>
                              </button>
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#B3A899]">
                                <Camera className="h-8 w-8 opacity-40" />
                                <span className="text-xs">Belum ada media</span>
                              </div>
                            )}

                            {/* Top Badges (disembunyikan saat video sedang diputar agar kontrol player tidak tertutup) */}
                            {!isPlayingInline && (
                              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
                                <span className="font-mono-tabular rounded-lg border border-[#D4AF37]/50 bg-[#0B0A09]/85 px-2.5 py-1 text-xs font-bold text-[#E8C96D] backdrop-blur-sm">
                                  #{cand.nomorUrut}
                                </span>
                                <span className="rounded-lg border border-white/15 bg-[#0B0A09]/80 px-2.5 py-1 text-[11px] font-medium text-[#F7F3EB] backdrop-blur-sm">
                                  {cand.kategoriNama}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Card Info */}
                          <div className="flex flex-1 flex-col p-5">
                            <div className="flex-1">
                              <h3 className="font-display text-xl font-bold text-[#F7F3EB]">
                                {cand.nama}
                              </h3>
                              {cand.asal && (
                                <p className="mt-0.5 text-xs font-medium text-[#D4AF37]/90">
                                  {cand.asal}
                                </p>
                              )}
                              {cand.judulKarya && (
                                <p className="mt-2.5 text-sm font-semibold text-[#F7F3EB]">
                                  &ldquo;{cand.judulKarya}&rdquo;
                                </p>
                              )}
                              {cand.deskripsi && (
                                <p className="mt-1.5 text-xs leading-relaxed text-[#B3A899]">
                                  {cand.deskripsi}
                                </p>
                              )}
                            </div>

                            {/* Skor Publik atau Tersembunyi */}
                            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5 text-xs">
                              <span className="text-[#B3A899]">Perolehan Suara</span>
                              {data.leaderboardVisible && cand.totalVotes !== undefined ? (
                                <span className="font-mono-tabular text-sm font-bold text-[#E8C96D]">
                                  {formatNumber(cand.totalVotes)} suara
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#B3A899]">
                                  <EyeOff className="h-3.5 w-3.5 text-[#D4AF37]/70" />
                                  <span>Disembunyikan</span>
                                </span>
                              )}
                            </div>

                            {/* Action Buttons */}
                            <div className="mt-4 flex flex-col gap-2">
                              {parsedVideo && parsedVideo.canPlayInline ? (
                                <div className="grid grid-cols-12 gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isPlayingInline
                                        ? setPlayingCandidateId(null)
                                        : handleStartInlineVideo(cand.id)
                                    }
                                    className={`col-span-8 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                                      isPlayingInline
                                        ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                                        : "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E8C96D] hover:bg-[#D4AF37]/20"
                                    }`}
                                  >
                                    {isPlayingInline ? (
                                      <>
                                        <Square className="h-3 w-3 fill-current" />
                                        <span>Hentikan Video</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="h-3.5 w-3.5 fill-current" />
                                        <span>Putar Video</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPlayingCandidateId(null);
                                      setVideoState({
                                        url: cand.videoUrl,
                                        title: cand.judulKarya || cand.nama,
                                        subtitle: `No. ${cand.nomorUrut} — ${cand.nama} (${parsedVideo.label})`,
                                      });
                                    }}
                                    className="col-span-4 inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2.5 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 hover:bg-white/10"
                                    title="Tonton video dalam tampilan layar besar"
                                  >
                                    <Maximize2 className="h-3.5 w-3.5 text-[#E8C96D]" />
                                    <span>Besar</span>
                                  </button>
                                </div>
                              ) : parsedVideo ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPlayingCandidateId(null);
                                    setVideoState({
                                      url: cand.videoUrl,
                                      title: cand.judulKarya || cand.nama,
                                      subtitle: `No. ${cand.nomorUrut} — ${cand.nama} (${parsedVideo.label})`,
                                    });
                                  }}
                                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/20"
                                >
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                  <span>Tonton Video ({parsedVideo.label})</span>
                                </button>
                              ) : null}

                              <button
                                type="button"
                                disabled={!settings?.votingOpen}
                                onClick={() => {
                                  setPlayingCandidateId(null);
                                  setVotingCandidate(cand);
                                }}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#B3A899]"
                              >
                                <Heart className="h-4 w-4" />
                                <span>
                                  {settings?.votingOpen ? "Dukung Kandidat Ini" : "Voting Ditutup"}
                                </span>
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Backend Pagination */}
                  {data.pagination.totalPages > 1 && (
                    <div className="mt-7 flex items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={data.pagination.page <= 1 || loading}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#141210] px-3.5 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Sebelumnya</span>
                      </button>
                      <span className="font-mono-tabular text-xs text-[#B3A899]">
                        Halaman <strong className="text-[#E8C96D]">{data.pagination.page}</strong> /{" "}
                        {data.pagination.totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={data.pagination.page >= data.pagination.totalPages || loading}
                        onClick={() => setPage((p) => p + 1)}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#141210] px-3.5 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 disabled:opacity-40"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="editorial-card rounded-2xl px-6 py-12 text-center">
                  <p className="text-sm text-[#B3A899]">
                    Tidak ditemukan kandidat yang sesuai dengan pencarian Anda.
                  </p>
                </div>
              )}
            </section>

            <div className="gold-rule" />

            {/* WALL OF SUPPORT & CEK STRUK TRANSAKSI */}
            <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Cek Struk Transaksi */}
              <div id="cek-struk" className="scroll-mt-24 lg:col-span-5">
                <div className="editorial-card rounded-2xl p-6">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                    <Receipt className="h-4 w-4" />
                    <span>Verifikasi Mandiri</span>
                  </div>
                  <h2 className="font-display mt-1.5 text-2xl font-bold text-[#F7F3EB]">
                    Cek Struk Transaksi
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#B3A899]">
                    Masukkan kode transaksi Anda untuk memantau apakah bukti pembayaran sudah diverifikasi oleh panitia.
                  </p>

                  <form onSubmit={handleCheckReceipt} className="mt-4 flex gap-2">
                    <input
                      type="text"
                      value={receiptCodeInput}
                      onChange={(e) => setReceiptCodeInput(e.target.value.toUpperCase())}
                      placeholder="Contoh: VN5-20261222-001"
                      className="font-mono-tabular flex-1 rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB] placeholder:font-sans placeholder:text-[#B3A899]/50"
                    />
                    <button
                      type="submit"
                      disabled={checkingReceipt}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B0A09] hover:bg-[#E8C96D] disabled:opacity-50"
                    >
                      {checkingReceipt ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      <span>Cek</span>
                    </button>
                  </form>

                  {receiptError && (
                    <div className="mt-4 rounded-xl border border-[#B91C1C]/40 bg-[#B91C1C]/15 px-4 py-3 text-xs text-[#FCA5A5]">
                      {receiptError}
                    </div>
                  )}

                  {receiptResult && (
                    <div className="mt-4 rounded-2xl border border-[#D4AF37]/30 bg-[#0B0A09] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                        <span className="font-mono-tabular text-sm font-bold text-[#E8C96D]">
                          {receiptResult.kodeTransaksi}
                        </span>
                        {receiptResult.status === "APPROVED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>TERVERIFIKASI (SAH)</span>
                          </span>
                        ) : receiptResult.status === "REJECTED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/50 bg-[#B91C1C]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#FCA5A5]">
                            <XCircle className="h-3.5 w-3.5" />
                            <span>DITOLAK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#E8C96D]">
                            <Clock className="h-3.5 w-3.5" />
                            <span>MENUNGGU VERIFIKASI</span>
                          </span>
                        )}
                      </div>

                      <dl className="mt-3 space-y-2 text-xs">
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#B3A899]">Kandidat</dt>
                          <dd className="text-right font-semibold text-[#F7F3EB]">
                            {receiptResult.namaKandidat} ({receiptResult.kategoriNama})
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#B3A899]">Pendukung</dt>
                          <dd className="text-right text-[#F7F3EB]">{receiptResult.displayName}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#B3A899]">Jumlah Suara</dt>
                          <dd className="font-mono-tabular text-right font-semibold text-[#F7F3EB]">
                            {formatNumber(receiptResult.jumlahVote)} suara
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#B3A899]">Total Nominal</dt>
                          <dd className="font-mono-tabular text-right font-bold text-[#E8C96D]">
                            {formatRupiah(receiptResult.totalNominal)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#B3A899]">Waktu Kirim</dt>
                          <dd className="font-mono-tabular text-right text-[#B3A899]">
                            {receiptResult.waktuTransaksi}
                          </dd>
                        </div>
                        {receiptResult.verifiedAt && (
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#B3A899]">Waktu Verifikasi</dt>
                            <dd className="font-mono-tabular text-right text-[#B3A899]">
                              {receiptResult.verifiedAt}
                            </dd>
                          </div>
                        )}
                      </dl>

                      {receiptResult.catatanAdmin && (
                        <div className="mt-3 rounded-lg border border-white/10 bg-[#141210] px-3 py-2 text-xs text-[#F7F3EB]">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                            Catatan Panitia
                          </span>
                          <p className="mt-0.5 text-[#B3A899]">{receiptResult.catatanAdmin}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Wall of Support */}
              <div id="dukungan" className="scroll-mt-24 lg:col-span-7">
                <div className="editorial-card rounded-2xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                        <Heart className="h-4 w-4 text-[#DC2626]" />
                        <span>Dukungan Terverifikasi</span>
                      </div>
                      <h2 className="font-display mt-1.5 text-2xl font-bold text-[#F7F3EB]">
                        Wall of Support
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchSupportWall(1, false, true)}
                      disabled={loadingSupport}
                      className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB]"
                      aria-label="Muat ulang dukungan terbaru"
                    >
                      <RefreshCw className={`h-4 w-4 ${loadingSupport ? "animate-spin" : ""}`} />
                    </button>
                  </div>

                  {supportItems.length === 0 ? (
                    <div className="mt-5 rounded-xl border border-white/10 bg-[#0B0A09]/60 px-4 py-10 text-center text-sm text-[#B3A899]">
                      {loadingSupport
                        ? "Memuat pesan dukungan terbaru..."
                        : "Belum ada dukungan terverifikasi. Jadilah pendukung pertama untuk kandidat favoritmu!"}
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      {supportItems.map((item) => (
                        <div
                          key={item.kodeTransaksi}
                          className="rounded-xl border border-white/10 bg-[#0B0A09]/80 p-4 hover:border-[#D4AF37]/30"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="text-sm font-semibold text-[#F7F3EB]">
                                {item.displayName}
                              </span>
                              <span className="mx-1.5 text-xs text-[#B3A899]">mendukung</span>
                              <span className="text-sm font-semibold text-[#E8C96D]">
                                {item.namaKandidat}
                              </span>
                              <span className="ml-1.5 rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[#B3A899]">
                                {item.kategoriNama}
                              </span>
                            </div>
                            <span className="font-mono-tabular shrink-0 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-1 text-xs font-bold text-[#E8C96D]">
                              +{formatNumber(item.jumlahVote)} suara
                            </span>
                          </div>
                          {item.pesanDukungan && (
                            <p className="mt-2 text-xs leading-relaxed text-[#F7F3EB]/85 sm:text-sm">
                              &ldquo;{item.pesanDukungan}&rdquo;
                            </p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#B3A899]">
                            <span className="font-mono-tabular">{item.kodeTransaksi}</span>
                            <span className="font-mono-tabular">{item.waktuTransaksi} WIB</span>
                          </div>
                        </div>
                      ))}

                      {supportHasMore && (
                        <button
                          type="button"
                          disabled={loadingSupport}
                          onClick={() => fetchSupportWall(supportPage + 1, true)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#141210] py-2.5 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/10 disabled:opacity-50"
                        >
                          {loadingSupport && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>Muat Dukungan Lainnya</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="mt-14 border-t border-[#D4AF37]/15 bg-[#080706]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-[#B3A899] sm:flex-row sm:px-6">
          <p>
            <strong className="font-display text-sm text-[#F7F3EB]">
              {settings?.eventName || "Vination 5"}
            </strong>{" "}
            — E-Voting Juara Favorit Resmi.
          </p>
          <div className="flex items-center gap-4">
            <a href="#cek-struk" className="hover:text-[#E8C96D]">
              Cek Struk
            </a>
            <Link href="/admin" className="hover:text-[#E8C96D]">
              Panel Panitia (/admin)
            </Link>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {settings && (
        <VoteModal
          candidate={votingCandidate}
          settings={settings}
          onClose={() => setVotingCandidate(null)}
          onSuccessReceipt={(rec) => {
            setReceiptCodeInput(rec.kodeTransaksi);
            setReceiptResult(rec);
            setReceiptError(null);
            publicCacheRef.current.clear();
          }}
          onPreviewImage={(url, title) => setLightboxState({ url, title })}
        />
      )}

      <LightboxModal
        imageUrl={lightboxState?.url || null}
        title={lightboxState?.title}
        subtitle={lightboxState?.subtitle}
        onClose={() => setLightboxState(null)}
      />

      <VideoModal
        videoUrl={videoState?.url || null}
        title={videoState?.title}
        subtitle={videoState?.subtitle}
        onClose={() => setVideoState(null)}
      />
    </div>
  );
}
