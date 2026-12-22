"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import type { Category, PaginatedTransactions, Wallet } from "@/types/monetra";
import {
  formatDateId,
  formatDateTimeTable,
  formatPrintedTimestamp,
  formatRupiah,
} from "@/lib/format";
import { exportTransactionsToPdf } from "@/lib/exportPdf";
import { exportTransactionsToCsv, exportTransactionsToExcel } from "@/lib/exportExcel";
import { useToast } from "@/components/ui/ToastProvider";

interface ReportsViewProps {
  wallets: Wallet[];
  categories: Category[];
  refreshToken: number;
}

export function ReportsView({ wallets, categories, refreshToken }: ReportsViewProps) {
  const { showToast } = useToast();

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [walletFilter, setWalletFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [includeWalletCol, setIncludeWalletCol] = useState(false);

  const [reportData, setReportData] = useState<PaginatedTransactions | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("exportAll", "1");
      if (typeFilter) qs.set("type", typeFilter);
      if (walletFilter) qs.set("walletId", walletFilter);
      if (categoryFilter) qs.set("categoryId", categoryFilter);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);

      const res = await fetch(`/api/transactions?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat data laporan.");
      setReportData(json);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat laporan.", "error");
    } finally {
      setLoading(false);
    }
  }, [typeFilter, walletFilter, categoryFilter, dateFrom, dateTo, showToast]);

  useEffect(() => {
    void fetchReport();
  }, [fetchReport, refreshToken]);

  const periodLabel =
    dateFrom && dateTo
      ? `${formatDateId(dateFrom)} - ${formatDateId(dateTo)}`
      : dateFrom
      ? `Mulai ${formatDateId(dateFrom)}`
      : dateTo
      ? `Sampai ${formatDateId(dateTo)}`
      : undefined;

  const handleDownloadPdf = () => {
    if (!reportData || reportData.items.length === 0) {
      showToast("Tidak ada data transaksi untuk dicetak ke PDF.", "warning");
      return;
    }
    setExporting(true);
    try {
      exportTransactionsToPdf({
        transactions: reportData.items,
        summary: reportData.summary,
        periodLabel,
        includeWalletColumn: includeWalletCol,
      });
      showToast("Laporan PDF 1-baris berhasil diunduh!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membuat PDF.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!reportData || reportData.items.length === 0) {
      showToast("Tidak ada data transaksi untuk diekspor.", "warning");
      return;
    }
    setExporting(true);
    try {
      const [debtsRes, savRes] = await Promise.all([
        fetch("/api/debts").then((r) => (r.ok ? r.json() : { items: [] })),
        fetch("/api/savings").then((r) => (r.ok ? r.json() : { items: [] })),
      ]);
      exportTransactionsToExcel(
        reportData.items,
        reportData.summary,
        debtsRes.items || [],
        savRes.items || []
      );
      showToast("Laporan Excel (.xlsx) berhasil diunduh!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal mengekspor Excel.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!reportData || reportData.items.length === 0) {
      showToast("Tidak ada data transaksi untuk diekspor.", "warning");
      return;
    }
    exportTransactionsToCsv(reportData.items);
    showToast("File CSV berhasil diunduh!", "success");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Laporan PDF & Excel</h1>
          <p className="text-xs text-slate-500">
            Format PDF kompak (font 7.7pt) dengan jaminan 1 pencatatan tampil rapi dalam 1 baris.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={exporting || loading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white px-4 py-2.5 text-xs font-bold shadow-xs cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Unduh PDF</span>
          </button>
          <button
            type="button"
            disabled={exporting || loading}
            onClick={() => void handleDownloadExcel()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-2.5 text-xs font-bold shadow-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            disabled={exporting || loading}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2.5 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Laporan */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Tipe
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">Semua Tipe</option>
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
              <option value="transfer">Transfer</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Dompet
            </label>
            <select
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">Semua Dompet</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 md:col-span-1">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Kategori
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={includeWalletCol}
            onChange={(e) => setIncludeWalletCol(e.target.checked)}
            className="w-4 h-4 accent-emerald-600"
          />
          <span>Sertakan kolom &ldquo;Dompet&rdquo; di tabel PDF (tetap 1 baris per pencatatan)</span>
        </label>
      </div>

      {/* Pratinjau Dokumen PDF (Sesuai Referensi User) */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 sm:p-7">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#166CA8]">
            Laporan Keuangan Monetra
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dicetak pada: {formatPrintedTimestamp()} | Total Transaksi:{" "}
            {reportData?.items.length ?? 0}
            {periodLabel ? ` | Periode: ${periodLabel}` : ""}
          </p>
        </div>

        {/* Box Ringkasan 3 Kolom seperti Contoh PDF */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4 rounded-xl bg-[#F4F5F7] p-3.5 sm:p-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
              TOTAL PEMASUKAN
            </p>
            <p className="mt-1 text-xs sm:text-base font-extrabold text-[#15803D] tabular-nums">
              {formatRupiah(reportData?.summary.income ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
              TOTAL PENGELUARAN
            </p>
            <p className="mt-1 text-xs sm:text-base font-extrabold text-[#DC2626] tabular-nums">
              {formatRupiah(reportData?.summary.expense ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">
              SELISIH (SURPLUS)
            </p>
            <p
              className={`mt-1 text-xs sm:text-base font-extrabold tabular-nums ${
                (reportData?.summary.surplus ?? 0) < 0 ? "text-[#DC2626]" : "text-[#15803D]"
              }`}
            >
              {formatRupiah(reportData?.summary.surplus ?? 0)}
            </p>
          </div>
        </div>

        {/* Pratinjau Tabel 1 Baris */}
        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            </div>
          ) : !reportData || reportData.items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Belum ada transaksi pada filter ini.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
              <thead>
                <tr className="bg-[#EEF0F3] text-slate-800 border-b border-slate-300">
                  <th className="py-2 px-2 font-bold whitespace-nowrap">Tanggal</th>
                  <th className="py-2 px-2 font-bold whitespace-nowrap">Tipe</th>
                  <th className="py-2 px-2 font-bold whitespace-nowrap">Kategori</th>
                  {includeWalletCol && (
                    <th className="py-2 px-2 font-bold whitespace-nowrap">Dompet</th>
                  )}
                  <th className="py-2 px-2 font-bold whitespace-nowrap">Nominal</th>
                  <th className="py-2 px-2 font-bold whitespace-nowrap">Catatan</th>
                </tr>
              </thead>
              <tbody>
                {reportData.items.map((tx, idx) => (
                  <tr
                    key={tx.id}
                    className={idx % 2 === 1 ? "bg-[#F9FAFB]" : "bg-white"}
                  >
                    <td className="py-1.5 px-2 whitespace-nowrap tabular-nums text-slate-700">
                      {formatDateTimeTable(tx.transactiondate)}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap text-slate-700">
                      {tx.type === "income" ? "Masuk" : tx.type === "expense" ? "Keluar" : "Transfer"}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap text-slate-700">
                      {tx.categoryname}
                    </td>
                    {includeWalletCol && (
                      <td className="py-1.5 px-2 whitespace-nowrap text-slate-700">
                        {tx.walletName}
                      </td>
                    )}
                    <td
                      className={`py-1.5 px-2 whitespace-nowrap font-bold tabular-nums ${
                        tx.type === "income"
                          ? "text-[#15803D]"
                          : tx.type === "expense"
                          ? "text-[#DC2626]"
                          : "text-[#0284C7]"
                      }`}
                    >
                      {formatRupiah(tx.amount)}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap text-slate-700 max-w-[260px] truncate">
                      {tx.note || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
