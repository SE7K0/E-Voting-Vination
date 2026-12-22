"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Camera,
  CreditCard,
  FileText,
  Gauge,
  HandCoins,
  LayoutDashboard,
  ListOrdered,
  Loader2,
  LogOut,
  Menu,
  Mic,
  PiggyBank,
  Plus,
  RefreshCw,
  Sparkles,
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import type {
  ActiveTab,
  Category,
  DashboardSummary,
  SavingsGoal,
  Transaction,
  TransactionType,
  Wallet,
} from "@/types/monetra";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { monetraCache } from "@/lib/cache";
import { useToast } from "@/components/ui/ToastProvider";
import { AuthScreen } from "@/components/AuthScreen";
import { DashboardView } from "@/components/DashboardView";
import { TransactionsView } from "@/components/TransactionsView";
import { WalletsView } from "@/components/WalletsView";
import { DebtsView } from "@/components/DebtsView";
import { SavingsView } from "@/components/SavingsView";
import { BudgetsView } from "@/components/BudgetsView";
import { CalendarView } from "@/components/CalendarView";
import { ReportsView } from "@/components/ReportsView";
import { AiAssistantView } from "@/components/AiAssistantView";
import { TransactionModal } from "@/components/modals/TransactionModal";
import { VoiceCaptureModal } from "@/components/modals/VoiceCaptureModal";
import { ReceiptScanModal } from "@/components/modals/ReceiptScanModal";

interface BootstrapState {
  user: { id: string; email: string; name: string };
  wallets: Wallet[];
  categories: Category[];
  nextCodes: {
    TRX: string;
    TRF: string;
    HTG: string;
    SMP: string;
    KLD: string;
  };
  geminiConfigured: boolean;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Beranda", icon: LayoutDashboard },
  { id: "transactions", label: "Transaksi", icon: ListOrdered },
  { id: "wallets", label: "Dompet", icon: CreditCard },
  { id: "debts", label: "Hutang & Piutang", icon: HandCoins },
  { id: "savings", label: "Simpanan & Darurat", icon: PiggyBank },
  { id: "budgets", label: "Anggaran (Budget)", icon: Gauge },
  { id: "calendar", label: "Kalender", icon: CalendarDays },
  { id: "reports", label: "Laporan PDF/Excel", icon: FileText },
  { id: "ai", label: "Monetra AI", icon: Sparkles },
];

export function MonetraApp() {
  const { showToast, confirmAction } = useToast();

  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [refreshToken, setRefreshToken] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [bootstrap, setBootstrap] = useState<BootstrapState | null>(null);
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [savingsCacheForVoice, setSavingsCacheForVoice] = useState<SavingsGoal[]>([]);
  const [loadingDash, setLoadingDash] = useState(false);

  // Global modals & mobile drawers
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);

  const loadBootstrap = useCallback(async (force = false) => {
    if (!force) {
      const cached = monetraCache.get<BootstrapState>("bootstrap");
      if (cached) {
        setBootstrap(cached);
        return;
      }
    }
    const res = await fetch("/api/bootstrap");
    if (res.status === 401) {
      setIsAuthed(false);
      return;
    }
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Gagal memuat konfigurasi akun.");
    monetraCache.set("bootstrap", json);
    setBootstrap(json);
  }, []);

  const loadDashboard = useCallback(async (force = false) => {
    if (!force) {
      const cached = monetraCache.get<DashboardSummary>("dashboard");
      if (cached) {
        setDashboard(cached);
        return;
      }
    }
    setLoadingDash(true);
    try {
      const res = await fetch("/api/dashboard");
      if (res.status === 401) {
        setIsAuthed(false);
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat ringkasan beranda.");
      monetraCache.set("dashboard", json);
      setDashboard(json);
    } finally {
      setLoadingDash(false);
    }
  }, []);

  const checkSessionAndInit = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setIsAuthed(false);
      setAuthChecked(true);
      return;
    }
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        setIsAuthed(true);
        await Promise.all([loadBootstrap(false), loadDashboard(false)]);
      } else {
        setIsAuthed(false);
      }
    } catch {
      setIsAuthed(false);
    } finally {
      setAuthChecked(true);
    }
  }, [loadBootstrap, loadDashboard]);

  useEffect(() => {
    void checkSessionAndInit();
  }, [checkSessionAndInit]);

  const handleMutated = useCallback(() => {
    // Invalidate related memory caches & bump refreshToken so active view re-syncs seamlessly
    monetraCache.clearAll();
    setRefreshToken((t) => t + 1);
    void Promise.all([loadBootstrap(true), loadDashboard(true)]).catch(() => {});
  }, [loadBootstrap, loadDashboard]);

  const handleForceRefresh = async () => {
    setSyncing(true);
    try {
      monetraCache.clearAll();
      setRefreshToken((t) => t + 1);
      await Promise.all([loadBootstrap(true), loadDashboard(true)]);
      showToast("Data berhasil disinkronkan dari Cloud.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyegarkan data.", "error");
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenVoice = async () => {
    setQuickSheetOpen(false);
    setVoiceOpen(true);
    // Warm savings list if not yet cached for voice savings routing
    const cached = monetraCache.get<{ items: SavingsGoal[] }>("savings");
    if (cached?.items) {
      setSavingsCacheForVoice(cached.items);
    } else {
      try {
        const res = await fetch("/api/savings");
        if (res.ok) {
          const j = await res.json();
          monetraCache.set("savings", j);
          setSavingsCacheForVoice(j.items || []);
        }
      } catch {
        // non-blocking
      }
    }
  };

  const handleOpenReceipt = () => {
    setQuickSheetOpen(false);
    setReceiptOpen(true);
  };

  const handleOpenManual = (defaultType: TransactionType = "expense") => {
    setQuickSheetOpen(false);
    setEditingTx(null);
    setTxDefaultType(defaultType);
    setTxModalOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: "Keluar dari Monetra?",
      message: "Anda perlu masuk kembali menggunakan email & kata sandi untuk melihat data Anda.",
      confirmLabel: "Ya, Keluar",
    });
    if (!ok) return;

    const supabase = createClient();
    await supabase.auth.signOut();
    monetraCache.clearAll();
    setBootstrap(null);
    setDashboard(null);
    setIsAuthed(false);
    setMoreDrawerOpen(false);
    showToast("Anda telah keluar dari akun.", "info");
  };

  const navigateTo = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMoreDrawerOpen(false);
    if (tab === "dashboard") {
      void loadDashboard(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F9F7] gap-3">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg">
          <WalletIcon className="w-6 h-6" />
        </div>
        <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          <span>Menyiapkan Monetra...</span>
        </div>
      </div>
    );
  }

  if (!isAuthed) {
    return (
      <AuthScreen
        onSuccess={() => {
          setIsAuthed(true);
          void Promise.all([loadBootstrap(true), loadDashboard(true)]).catch((err) => {
            showToast(
              err instanceof Error ? err.message : "Gagal memuat data awal.",
              "error"
            );
          });
        }}
      />
    );
  }

  const wallets = bootstrap?.wallets || [];
  const categories = bootstrap?.categories || [];
  const nextCodes = bootstrap?.nextCodes || {
    TRX: "TRX-202612-001",
    TRF: "TRF-202612-001",
    HTG: "HTG-202612-001",
    SMP: "SMP-202612-001",
    KLD: "KLD-202612-001",
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab);

  return (
    <div className="min-h-screen bg-[#F4F9F7] flex flex-col lg:flex-row">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-emerald-100/90 z-30">
        <div className="px-5 py-5 flex items-center gap-2.5 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
            <WalletIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Monetra
            </span>
            <p className="text-[10px] font-semibold text-emerald-700 -mt-0.5">
              Keuangan Pintar
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/20"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">
                {bootstrap?.user.name || "Pengguna"}
              </p>
              <p className="text-[10px] text-slate-500 truncate">
                {bootstrap?.user.email || ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              title="Keluar Akun"
              aria-label="Keluar Akun"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* TOPBAR (Desktop & Mobile) */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-emerald-100/80 px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <WalletIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {activeNavMeta?.label || "Monetra"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void handleOpenVoice()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 px-3 py-2 text-xs font-bold cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Suara</span>
            </button>
            <button
              type="button"
              onClick={handleOpenReceipt}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 px-3 py-2 text-xs font-bold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Scan Struk</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo("ai")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-2.5 sm:px-3 py-2 text-xs font-bold shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleForceRefresh()}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Data dari Cloud"
              aria-label="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin text-emerald-600" : ""}`} />
            </button>
          </div>
        </header>

        {/* ACTIVE PAGE CONTENT */}
        <main className="flex-1 px-4 sm:px-6 py-5 pb-24 lg:pb-8 max-w-6xl w-full mx-auto">
          {activeTab === "dashboard" && (
            <DashboardView
              data={dashboard}
              loading={loadingDash}
              userName={bootstrap?.user.name || "Sahabat Monetra"}
              onNavigate={navigateTo}
              onOpenVoice={() => void handleOpenVoice()}
              onOpenReceipt={handleOpenReceipt}
              onOpenManualTx={() => handleOpenManual("expense")}
            />
          )}

          {activeTab === "transactions" && (
            <TransactionsView
              wallets={wallets}
              categories={categories}
              refreshToken={refreshToken}
              onOpenManual={() => handleOpenManual("expense")}
              onOpenVoice={() => void handleOpenVoice()}
              onOpenReceipt={handleOpenReceipt}
              onEditTx={handleEditTx}
              onMutated={handleMutated}
            />
          )}

          {activeTab === "wallets" && (
            <WalletsView
              wallets={wallets}
              categories={categories}
              onOpenTransfer={() => handleOpenManual("transfer")}
              onMutated={handleMutated}
            />
          )}

          {activeTab === "debts" && (
            <DebtsView
              wallets={wallets}
              nextHtgCode={nextCodes.HTG}
              refreshToken={refreshToken}
              onMutated={handleMutated}
            />
          )}

          {activeTab === "savings" && (
            <SavingsView
              wallets={wallets}
              nextSmpCode={nextCodes.SMP}
              refreshToken={refreshToken}
              onMutated={handleMutated}
            />
          )}

          {activeTab === "budgets" && (
            <BudgetsView
              categories={categories}
              refreshToken={refreshToken}
              onMutated={handleMutated}
            />
          )}

          {activeTab === "calendar" && (
            <CalendarView
              nextKldCode={nextCodes.KLD}
              refreshToken={refreshToken}
              onMutated={handleMutated}
            />
          )}

          {activeTab === "reports" && (
            <ReportsView
              wallets={wallets}
              categories={categories}
              refreshToken={refreshToken}
            />
          )}

          {activeTab === "ai" && (
            <AiAssistantView geminiConfigured={Boolean(bootstrap?.geminiConfigured)} />
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION + TOMBOL LAINNYA (Standar ZettBOT Bagian 8 #4) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-emerald-100 px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        <button
          type="button"
          onClick={() => navigateTo("dashboard")}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
            activeTab === "dashboard" ? "text-emerald-700" : "text-slate-500"
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo("transactions")}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
            activeTab === "transactions" ? "text-emerald-700" : "text-slate-500"
          }`}
        >
          <ListOrdered className="w-5 h-5" />
          <span>Transaksi</span>
        </button>

        {/* Center Quick Capture FAB */}
        <button
          type="button"
          onClick={() => setQuickSheetOpen(true)}
          className="-mt-6 w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center cursor-pointer"
          aria-label="Catat Cepat"
        >
          <Plus className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={() => navigateTo("debts")}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
            activeTab === "debts" ? "text-emerald-700" : "text-slate-500"
          }`}
        >
          <HandCoins className="w-5 h-5" />
          <span>Hutang</span>
        </button>

        {/* Rightmost Overflow "Lainnya" Button */}
        <button
          type="button"
          onClick={() => setMoreDrawerOpen(true)}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
            ["wallets", "savings", "budgets", "calendar", "reports", "ai"].includes(activeTab)
              ? "text-emerald-700"
              : "text-slate-500"
          }`}
        >
          <Menu className="w-5 h-5" />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* MOBILE QUICK CAPTURE SHEET */}
      {quickSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickSheetOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-white p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Catat Cepat</h3>
              <button
                type="button"
                onClick={() => setQuickSheetOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => void handleOpenVoice()}
                className="flex flex-col items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 font-bold text-xs cursor-pointer"
              >
                <Mic className="w-6 h-6 text-emerald-600" />
                <span>Mikrofon</span>
              </button>
              <button
                type="button"
                onClick={handleOpenReceipt}
                className="flex flex-col items-center gap-2 rounded-2xl bg-sky-50 border border-sky-200 p-4 text-sky-800 font-bold text-xs cursor-pointer"
              >
                <Camera className="w-6 h-6 text-sky-600" />
                <span>Scan Struk</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenManual("expense")}
                className="flex flex-col items-center gap-2 rounded-2xl bg-slate-100 border border-slate-200 p-4 text-slate-800 font-bold text-xs cursor-pointer"
              >
                <Plus className="w-6 h-6 text-slate-700" />
                <span>Manual</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE "LAINNYA" OVERFLOW DRAWER */}
      {moreDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreDrawerOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-white p-5 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Menu Lainnya</h3>
                <p className="text-xs text-slate-500">{bootstrap?.user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((i) =>
                ["wallets", "savings", "budgets", "calendar", "reports", "ai"].includes(i.id)
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left text-xs font-bold cursor-pointer ${
                      active
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-800 border-slate-200/80 hover:border-emerald-300"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 py-3 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </div>
      )}

      {/* GLOBAL MODALS */}
      <TransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        wallets={wallets}
        categories={categories}
        nextTrxCode={nextCodes.TRX}
        nextTrfCode={nextCodes.TRF}
        editingTx={editingTx}
        defaultType={txDefaultType}
        onSaved={handleMutated}
      />

      <VoiceCaptureModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        wallets={wallets}
        categories={categories}
        savingsGoals={savingsCacheForVoice}
        onSaved={handleMutated}
      />

      <ReceiptScanModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        wallets={wallets}
        categories={categories}
        onSaved={handleMutated}
      />
    </div>
  );
}
