"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Camera,
  HandCoins,
  Mic,
  PiggyBank,
  Plus,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet as WalletIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ActiveTab, DashboardSummary } from "@/types/monetra";
import {
  formatDateId,
  formatDateTimeTable,
  formatRupiah,
  formatShortRupiah,
  getDueBadgeText,
} from "@/lib/format";

interface DashboardViewProps {
  data: DashboardSummary | null;
  loading: boolean;
  userName: string;
  onNavigate: (tab: ActiveTab) => void;
  onOpenVoice: () => void;
  onOpenReceipt: () => void;
  onOpenManualTx: () => void;
}

export function DashboardView({
  data,
  loading,
  userName,
  onNavigate,
  onOpenVoice,
  onOpenReceipt,
  onOpenManualTx,
}: DashboardViewProps) {
  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-32 rounded-3xl bg-emerald-100/60" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  const summary = data;
  const emergencyPct =
    summary && summary.totalEmergencyTarget > 0
      ? Math.min(
          100,
          Math.round((summary.totalEmergencyFund / summary.totalEmergencyTarget) * 100)
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Hero Quick Capture Strip */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 p-5 sm:p-6 text-white shadow-lg shadow-emerald-900/10">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10 blur-xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Halo, {userName}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
              Catat keuangan lebih cepat hari ini
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/90 mt-1">
              Bicara langsung ke mikrofon, foto struk belanja, atau tanya Monetra AI.
            </p>
          </div>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenVoice}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 px-3 py-2.5 text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
            >
              <Mic className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>Suara</span>
            </button>
            <button
              type="button"
              onClick={onOpenReceipt}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3 py-2.5 text-xs sm:text-sm font-bold backdrop-blur-xs cursor-pointer"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>Struk</span>
            </button>
            <button
              type="button"
              onClick={onOpenManualTx}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3 py-2.5 text-xs sm:text-sm font-bold backdrop-blur-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Manual</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid 2-3 Kolom Kartu Metrik (Anti-Tumpuk Vertikal - Standar ZettBOT Bagian 8 #5) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate("wallets")}
          className="text-left rounded-2xl bg-white border border-emerald-100 p-4 shadow-xs hover:shadow-md hover:border-emerald-300 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500">
              Total Saldo
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <WalletIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2.5 text-base sm:text-xl font-extrabold text-slate-900 tabular-nums">
            {formatRupiah(summary?.totalBalance ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary?.wallets.length ?? 0} dompet aktif
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("transactions")}
          className="text-left rounded-2xl bg-white border border-emerald-100 p-4 shadow-xs hover:shadow-md hover:border-emerald-300 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500">
              Pemasukan Bln Ini
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2.5 text-base sm:text-xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(summary?.monthlyIncome ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Total uang masuk</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("transactions")}
          className="text-left rounded-2xl bg-white border border-rose-100 p-4 shadow-xs hover:shadow-md hover:border-rose-300 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500">
              Pengeluaran Bln Ini
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2.5 text-base sm:text-xl font-extrabold text-rose-600 tabular-nums">
            {formatRupiah(summary?.monthlyExpense ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Total uang keluar</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("reports")}
          className="text-left rounded-2xl bg-white border border-sky-100 p-4 shadow-xs hover:shadow-md hover:border-sky-300 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500">
              Selisih (Surplus)
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`mt-2.5 text-base sm:text-xl font-extrabold tabular-nums ${
              (summary?.monthlySurplus ?? 0) < 0 ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {formatRupiah(summary?.monthlySurplus ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Pemasukan - Pengeluaran</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("debts")}
          className="text-left rounded-2xl bg-white border border-amber-100 p-4 shadow-xs hover:shadow-md hover:border-amber-300 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500">
              Hutang / Piutang
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <HandCoins className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2.5 text-base sm:text-xl font-extrabold text-amber-700 tabular-nums">
            {formatRupiah(summary?.totalDebtRemaining ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Piutang: {formatShortRupiah(summary?.totalReceivableRemaining ?? 0)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("savings")}
          className="text-left rounded-2xl bg-white border border-teal-100 p-4 shadow-xs hover:shadow-md hover:border-teal-300 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500">
              Dana Darurat
            </span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2.5 text-base sm:text-xl font-extrabold text-teal-700 tabular-nums">
            {formatRupiah(summary?.totalEmergencyFund ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {summary && summary.totalEmergencyTarget > 0
              ? `${emergencyPct}% tercapai • Tabungan ${formatShortRupiah(summary.totalSavingsFund)}`
              : `Simpanan lain: ${formatShortRupiah(summary?.totalSavingsFund ?? 0)}`}
          </p>
        </button>
      </div>

      {/* Pengingat Jatuh Tempo & Peringatan Anggaran (2 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pengingat Jatuh Tempo dari Kalender & Hutang */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <CalendarClock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pengingat Jatuh Tempo</h2>
                <p className="text-[11px] text-slate-500">
                  Dari Kalender & Hutang/Piutang (14 hari ke depan)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Kalender</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!summary || summary.upcomingReminders.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 px-4 py-6 text-center">
              <p className="text-xs font-semibold text-slate-600">
                Belum ada jatuh tempo mendesak dalam 14 hari ke depan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("calendar")}
                className="mt-2 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                + Tambah jadwal di Kalender
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {summary.upcomingReminders.map((rem) => (
                <div
                  key={rem.id}
                  onClick={() => onNavigate(rem.source === "debt" ? "debts" : "calendar")}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 hover:border-amber-200 hover:bg-amber-50/30 px-3 py-2.5 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          rem.isOverdue
                            ? "bg-rose-100 text-rose-700"
                            : rem.daysDiff <= 3
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-700"
                        }`}
                      >
                        {getDueBadgeText(rem.daysDiff)}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {formatDateId(rem.date)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-0.5 truncate">
                      {rem.title}
                    </p>
                  </div>
                  {rem.amount !== null && (
                    <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums shrink-0">
                      {formatRupiah(rem.amount)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Peringatan Batas Anggaran (Budget) */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pantauan Batas Anggaran</h2>
                <p className="text-[11px] text-slate-500">
                  Otomatis menyala jika pemakaian kategori &ge; 75%
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("budgets")}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Atur Budget</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!summary || summary.budgetAlerts.length === 0 ? (
            <div className="rounded-xl bg-emerald-50/60 border border-dashed border-emerald-200 px-4 py-6 text-center">
              <p className="text-xs font-semibold text-emerald-800">
                Semua anggaran bulan ini masih dalam batas aman (atau belum diatur).
              </p>
              <button
                type="button"
                onClick={() => onNavigate("budgets")}
                className="mt-2 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                Kelola Batas Pengeluaran Bulanan
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.budgetAlerts.map((alert) => {
                const isOver = alert.status === "exceeded";
                return (
                  <div
                    key={alert.categoryId}
                    className={`rounded-xl border p-3 ${
                      isOver
                        ? "border-rose-200 bg-rose-50/50"
                        : "border-amber-200 bg-amber-50/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                        <AlertTriangle
                          className={`w-3.5 h-3.5 ${
                            isOver ? "text-rose-600" : "text-amber-600"
                          }`}
                        />
                        {alert.categoryName}
                      </span>
                      <span
                        className={`font-extrabold tabular-nums ${
                          isOver ? "text-rose-700" : "text-amber-700"
                        }`}
                      >
                        {alert.percent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-white/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isOver ? "bg-rose-500" : "bg-amber-500"
                        }`}
                        style={{ width: `${Math.min(100, alert.percent)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                      Terpakai {formatRupiah(alert.spent)} dari batas {formatRupiah(alert.limit)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Grafik Arus Kas 6 Bulan & Pengeluaran per Kategori */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Arus Kas 6 Bulan Terakhir</h2>
              <p className="text-[11px] text-slate-500">Perbandingan pemasukan & pengeluaran</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Masuk
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Keluar
              </span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summary?.monthlyTrend || []}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatShortRupiah(Number(v))}
                  tick={{ fontSize: 10, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value))}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="income" name="Pemasukan" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="expense" name="Pengeluaran" fill="#F43F5E" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900">Pengeluaran per Kategori</h2>
          <p className="text-[11px] text-slate-500 mb-3">Bulan berjalan</p>

          {!summary || summary.expenseByCategory.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Belum ada pengeluaran bulan ini.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-3">
              <div className="w-40 h-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.expenseByCategory}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={38}
                      outerRadius={66}
                      paddingAngle={3}
                    >
                      {summary.expenseByCategory.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatRupiah(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 w-full space-y-1.5">
                {summary.expenseByCategory.map((cat) => (
                  <div
                    key={cat.name}
                    className="flex items-center justify-between text-xs gap-2"
                  >
                    <span className="inline-flex items-center gap-2 text-slate-700 font-medium truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums shrink-0">
                      {formatRupiah(cat.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transaksi Terbaru */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Transaksi Terbaru</h2>
            <p className="text-[11px] text-slate-500">6 catatan terakhir Anda</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("transactions")}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {!summary || summary.recentTransactions.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 py-8 text-center">
            <p className="text-sm font-semibold text-slate-700">Belum ada transaksi tercatat</p>
            <p className="text-xs text-slate-500 mt-1">
              Coba tekan tombol Suara, Scan Struk, atau Catat Manual di atas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {summary.recentTransactions.map((tx) => {
              const isInc = tx.type === "income";
              const isExp = tx.type === "expense";
              return (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 px-2 -mx-2 rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isInc
                          ? "bg-emerald-50 text-emerald-600"
                          : isExp
                          ? "bg-rose-50 text-rose-600"
                          : "bg-sky-50 text-sky-600"
                      }`}
                    >
                      {isInc ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {tx.categoryname}
                        {tx.note ? (
                          <span className="font-normal text-slate-500"> &middot; {tx.note}</span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatDateTimeTable(tx.transactiondate)} &middot; {tx.walletName}
                        {tx.type === "transfer" && tx.targetWalletName
                          ? ` → ${tx.targetWalletName}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                        isInc
                          ? "text-emerald-700"
                          : isExp
                          ? "text-rose-600"
                          : "text-sky-600"
                      }`}
                    >
                      {isInc ? "+" : isExp ? "-" : ""}
                      {formatRupiah(tx.amount)}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">{tx.code}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
