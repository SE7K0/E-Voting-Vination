"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Filter,
  Loader2,
  Mic,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { Category, PaginatedTransactions, Transaction, Wallet } from "@/types/monetra";
import { formatDateTimeTable, formatRupiah } from "@/lib/format";
import { monetraCache } from "@/lib/cache";
import { useToast } from "@/components/ui/ToastProvider";

interface TransactionsViewProps {
  wallets: Wallet[];
  categories: Category[];
  refreshToken: number;
  onOpenManual: () => void;
  onOpenVoice: () => void;
  onOpenReceipt: () => void;
  onEditTx: (tx: Transaction) => void;
  onMutated: () => void;
}

export function TransactionsView({
  wallets,
  categories,
  refreshToken,
  onOpenManual,
  onOpenVoice,
  onOpenReceipt,
  onEditTx,
  onMutated,
}: TransactionsViewProps) {
  const { showToast, confirmAction } = useToast();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [walletFilter, setWalletFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const [data, setData] = useState<PaginatedTransactions | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [search]);

  const fetchTransactions = useCallback(async () => {
    const qs = new URLSearchParams();
    qs.set("page", String(page));
    qs.set("limit", "15");
    if (debouncedSearch) qs.set("search", debouncedSearch);
    if (typeFilter) qs.set("type", typeFilter);
    if (walletFilter) qs.set("walletId", walletFilter);
    if (categoryFilter) qs.set("categoryId", categoryFilter);
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);

    const cacheKey = `transactions:${qs.toString()}`;
    const cached = monetraCache.get<PaginatedTransactions>(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/transactions?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat transaksi.");
      monetraCache.set(cacheKey, json);
      setData(json);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat transaksi.", "error");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    debouncedSearch,
    typeFilter,
    walletFilter,
    categoryFilter,
    dateFrom,
    dateTo,
    showToast,
  ]);

  useEffect(() => {
    void fetchTransactions();
  }, [fetchTransactions, refreshToken]);

  const handleDelete = async (tx: Transaction) => {
    const ok = await confirmAction({
      title: "Hapus Transaksi?",
      message: `Transaksi ${tx.code} (${formatRupiah(tx.amount)}) akan dihapus dan saldo dompet terkait akan otomatis dikembalikan.`,
      confirmLabel: "Ya, Hapus",
      danger: true,
    });
    if (!ok) return;

    setDeletingId(tx.id);
    try {
      const res = await fetch(`/api/transactions/${tx.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus transaksi.");

      // Optimistic local UI removal + invalidate related caches
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.filter((i) => i.id !== tx.id),
              total: Math.max(0, prev.total - 1),
            }
          : prev
      );
      showToast("Transaksi berhasil dihapus & saldo disesuaikan.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setTypeFilter("");
    setWalletFilter("");
    setCategoryFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Header & Quick Capture Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Riwayat Transaksi</h1>
          <p className="text-xs text-slate-500">
            Pencarian, filter & halaman dijalankan langsung di backend agar tetap ringan.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenVoice}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 px-3 py-2 text-xs font-bold cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Suara</span>
          </button>
          <button
            type="button"
            onClick={onOpenReceipt}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 px-3 py-2 text-xs font-bold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Struk</span>
          </button>
          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Catat Manual</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Hasil Filter (Grid 3 Kolom Kompak) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-white border border-emerald-100 p-3 sm:p-4">
          <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-500">Pemasukan</p>
          <p className="mt-1 text-xs sm:text-lg font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(data?.summary.income ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-rose-100 p-3 sm:p-4">
          <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-500">Pengeluaran</p>
          <p className="mt-1 text-xs sm:text-lg font-extrabold text-rose-600 tabular-nums">
            {formatRupiah(data?.summary.expense ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-sky-100 p-3 sm:p-4">
          <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-500">Selisih</p>
          <p
            className={`mt-1 text-xs sm:text-lg font-extrabold tabular-nums ${
              (data?.summary.surplus ?? 0) < 0 ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {formatRupiah(data?.summary.surplus ?? 0)}
          </p>
        </div>
      </div>

      {/* Search & Filter Panel */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari catatan, kategori, atau kode transaksi..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs sm:text-sm focus:bg-white focus:border-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
              showFilters
                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">Semua Tipe</option>
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
              <option value="transfer">Transfer</option>
            </select>

            <select
              value={walletFilter}
              onChange={(e) => {
                setWalletFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">Semua Dompet</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type === "income" ? "Masuk" : "Keluar"})
                </option>
              ))}
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
              title="Dari Tanggal"
            />

            <div className="flex items-center gap-1.5 col-span-2 md:col-span-1">
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="flex-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                title="Sampai Tanggal"
              />
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Responsive Table (Fluid Typography + Anti-Teks Kepotong) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        {loading && !data ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Memuat riwayat transaksi...</span>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm font-bold text-slate-700">Belum ada transaksi yang cocok</p>
            <p className="text-xs text-slate-500 mt-1">
              Mulai catat menggunakan mikrofon, scan struk, atau form manual.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="monetra-table text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-3 font-bold">Tanggal & Kode</th>
                  <th className="py-3 px-2.5 font-bold">Tipe</th>
                  <th className="py-3 px-2.5 font-bold">Kategori & Dompet</th>
                  <th className="py-3 px-2.5 font-bold text-right">Nominal</th>
                  <th className="py-3 px-3 font-bold">Catatan</th>
                  <th className="py-3 px-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((tx) => {
                  const isInc = tx.type === "income";
                  const isExp = tx.type === "expense";
                  return (
                    <tr key={tx.id} className="hover:bg-emerald-50/30">
                      <td className="py-3 px-3 whitespace-nowrap align-top">
                        <div className="font-semibold text-slate-800 tabular-nums">
                          {formatDateTimeTable(tx.transactiondate)}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">{tx.code}</div>
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap align-top">
                        <span
                          className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            isInc
                              ? "bg-emerald-100 text-emerald-800"
                              : isExp
                              ? "bg-rose-100 text-rose-800"
                              : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {isInc ? "Masuk" : isExp ? "Keluar" : "Transfer"}
                        </span>
                      </td>
                      <td className="py-3 px-2.5 align-top">
                        <div className="font-bold text-slate-800">{tx.categoryname}</div>
                        <div className="text-[11px] text-slate-500">
                          {tx.walletName}
                          {tx.type === "transfer" && tx.targetWalletName
                            ? ` → ${tx.targetWalletName}`
                            : ""}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-2.5 whitespace-nowrap text-right font-extrabold tabular-nums align-top ${
                          isInc
                            ? "text-emerald-700"
                            : isExp
                            ? "text-rose-600"
                            : "text-sky-600"
                        }`}
                      >
                        {formatRupiah(tx.amount)}
                      </td>
                      <td className="py-3 px-3 text-slate-700 align-top max-w-[240px] break-words">
                        {tx.note || "-"}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-right align-top">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTx(tx)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-emerald-700 cursor-pointer"
                            aria-label="Edit transaksi"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === tx.id}
                            onClick={() => void handleDelete(tx)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                            aria-label="Hapus transaksi"
                          >
                            {deletingId === tx.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {data && data.total > 0 && (
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 bg-slate-50/70 text-xs">
            <span className="text-slate-600">
              Menampilkan halaman <strong className="text-slate-900">{data.page}</strong> dari{" "}
              <strong className="text-slate-900">{data.totalPages}</strong> ({data.total}{" "}
              transaksi)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
