"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import type {
  AdminTransactionItem,
  AdminTransactionsResponse,
  CategoryItem,
  TransactionStatus,
} from "@/lib/types";
import {
  buildVoterWhatsAppLink,
  formatNumber,
  formatRupiah,
  normalizeImageUrl,
} from "@/lib/format";

interface TransactionsTabProps {
  data: AdminTransactionsResponse | null;
  categories: CategoryItem[];
  loading: boolean;
  statusFilter: string;
  categoryFilter: string;
  searchInput: string;
  processingCode: string | null;
  onStatusFilterChange: (status: string) => void;
  onCategoryFilterChange: (catId: string) => void;
  onSearchInputChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onPageChange: (page: number) => void;
  onUpdateStatus: (kode: string, status: TransactionStatus, note: string) => Promise<void>;
  onPreviewProof: (url: string, title: string, subtitle?: string) => void;
}

export function TransactionsTab({
  data,
  categories,
  loading,
  statusFilter,
  categoryFilter,
  searchInput,
  processingCode,
  onStatusFilterChange,
  onCategoryFilterChange,
  onSearchInputChange,
  onSearchSubmit,
  onPageChange,
  onUpdateStatus,
  onPreviewProof,
}: TransactionsTabProps) {
  const [rejectTarget, setRejectTarget] = useState<AdminTransactionItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);

  const counts = data?.counts || { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };

  const statusChips: { key: string; label: string; count: number; accent: string }[] = [
    { key: "ALL", label: "Semua", count: counts.ALL, accent: "border-white/20 text-[#F7F3EB]" },
    { key: "PENDING", label: "Menunggu", count: counts.PENDING, accent: "border-[#D4AF37]/40 text-[#E8C96D]" },
    { key: "APPROVED", label: "Disetujui", count: counts.APPROVED, accent: "border-emerald-500/40 text-emerald-300" },
    { key: "REJECTED", label: "Ditolak", count: counts.REJECTED, accent: "border-[#DC2626]/50 text-[#FCA5A5]" },
  ];

  const handleConfirmReject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rejectTarget || submittingReject) return;
    setSubmittingReject(true);
    try {
      await onUpdateStatus(
        rejectTarget.kodeTransaksi,
        "REJECTED",
        rejectReason.trim() || "Bukti pembayaran tidak valid atau nominal belum sesuai."
      );
      setRejectTarget(null);
      setRejectReason("");
    } finally {
      setSubmittingReject(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <div className="editorial-card space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {statusChips.map((chip) => {
              const active = statusFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => onStatusFilterChange(chip.key)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                    active
                      ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                      : `bg-[#0B0A09] hover:bg-white/5 ${chip.accent}`
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-[11px] ${
                      active ? "bg-black/20 text-[#0B0A09]" : "bg-white/10"
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          <a
            href="/api/admin/export?type=transactions"
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-4 py-2 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/20"
          >
            <Download className="h-4 w-4" />
            <span>Download Rekap CSV</span>
          </a>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-xs text-[#F7F3EB] sm:w-52 sm:text-sm"
            aria-label="Filter kategori transaksi"
          >
            <option value="ALL">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nama}
              </option>
            ))}
          </select>

          <form onSubmit={onSearchSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#B3A899]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
                placeholder="Cari kode transaksi, nama pendukung, no. WA, atau kandidat..."
                className="w-full rounded-xl border border-white/15 bg-[#0B0A09] py-2.5 pr-3.5 pl-10 text-xs text-[#F7F3EB] placeholder:text-[#B3A899]/55 sm:text-sm"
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
      </div>

      {/* List Transaksi (Baris Gendut & Rapih — anti teks kepotong!) */}
      {loading && !data ? (
        <div className="editorial-card flex items-center justify-center rounded-2xl py-16 text-sm text-[#B3A899]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#D4AF37]" />
          <span>Memuat daftar transaksi...</span>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="editorial-card rounded-2xl px-6 py-12 text-center text-sm text-[#B3A899]">
          Tidak ada transaksi pada filter ini.
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((tx) => {
            const isBusy = processingCode === tx.kodeTransaksi;
            const waLink = buildVoterWhatsAppLink(tx);
            const proofSrc = normalizeImageUrl(tx.buktiBayarUrl);

            return (
              <div
                key={tx.kodeTransaksi}
                className={`editorial-card rounded-2xl p-4 sm:p-5 ${
                  tx.status === "PENDING" ? "border-[#D4AF37]/40" : ""
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  {/* Info Kiri */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular rounded-lg border border-[#D4AF37]/30 bg-[#0B0A09] px-2.5 py-1 text-xs font-bold text-[#E8C96D]">
                        {tx.kodeTransaksi}
                      </span>
                      {tx.status === "APPROVED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>DISETUJUI</span>
                        </span>
                      ) : tx.status === "REJECTED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/50 bg-[#B91C1C]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#FCA5A5]">
                          <XCircle className="h-3 w-3" />
                          <span>DITOLAK</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#E8C96D]">
                          <Clock className="h-3 w-3" />
                          <span>MENUNGGU VERIFIKASI</span>
                        </span>
                      )}
                      <span className="font-mono-tabular text-[11px] text-[#B3A899]">
                        {tx.waktuTransaksi} WIB
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 sm:text-sm">
                      <div>
                        <span className="text-[#B3A899]">Kandidat: </span>
                        <strong className="text-[#F7F3EB]">{tx.namaKandidat}</strong>{" "}
                        <span className="text-xs text-[#D4AF37]">({tx.kategoriNama})</span>
                      </div>
                      <div>
                        <span className="text-[#B3A899]">Pendukung: </span>
                        <strong className="text-[#F7F3EB]">{tx.namaVoter}</strong>
                        {tx.isAnonim && (
                          <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#B3A899]">
                            Tampil Anonim
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[#B3A899]">Suara & Nominal: </span>
                        <strong className="font-mono-tabular text-[#E8C96D]">
                          {formatNumber(tx.jumlahVote)} suara — {formatRupiah(tx.totalNominal)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#B3A899]">No. WhatsApp: </span>
                        <span className="font-mono-tabular text-[#F7F3EB]">{tx.noWhatsApp || "-"}</span>
                      </div>
                    </div>

                    {tx.pesanDukungan && (
                      <p className="rounded-lg border border-white/5 bg-[#0B0A09]/70 px-3 py-2 text-xs text-[#F7F3EB]/85">
                        Pesan: &ldquo;{tx.pesanDukungan}&rdquo;
                      </p>
                    )}

                    {tx.catatanAdmin && (
                      <p className="rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-1.5 text-xs text-[#FCA5A5]">
                        Catatan Admin: {tx.catatanAdmin}
                      </p>
                    )}
                  </div>

                  {/* Aksi Kanan: Bukti Bayar + WA + Approve/Reject */}
                  <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end">
                    <div className="flex flex-wrap items-center gap-2">
                      {proofSrc ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewProof(
                              proofSrc,
                              `Bukti Bayar — ${tx.kodeTransaksi}`,
                              `${tx.namaVoter} • ${formatNumber(tx.jumlahVote)} suara (${formatRupiah(tx.totalNominal)})`
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-2 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/20"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span>Lihat Bukti Bayar</span>
                        </button>
                      ) : (
                        <span className="rounded-xl border border-white/10 px-3 py-2 text-xs text-[#B3A899]">
                          Tanpa bukti
                        </span>
                      )}

                      {tx.noWhatsApp && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                          title="Hubungi voter lewat WhatsApp dengan pesan otomatis"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WA Voter</span>
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {tx.status !== "APPROVED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onUpdateStatus(tx.kodeTransaksi, "APPROVED", "")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>Setujui</span>
                        </button>
                      )}

                      {tx.status !== "REJECTED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectTarget(tx);
                            setRejectReason(tx.catatanAdmin || "");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Tolak</span>
                        </button>
                      )}

                      {tx.status !== "PENDING" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onUpdateStatus(tx.kodeTransaksi, "PENDING", "")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#B3A899] hover:bg-white/10 hover:text-[#F7F3EB] disabled:opacity-50"
                          title="Kembalikan ke status Menunggu"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Pending</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Backend Pagination */}
          {data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-3">
              <button
                type="button"
                disabled={data.pagination.page <= 1 || loading}
                onClick={() => onPageChange(data.pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#141210] px-3.5 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </button>
              <span className="font-mono-tabular text-xs text-[#B3A899]">
                Halaman <strong className="text-[#E8C96D]">{data.pagination.page}</strong> /{" "}
                {data.pagination.totalPages} ({data.pagination.total} data)
              </span>
              <button
                type="button"
                disabled={data.pagination.page >= data.pagination.totalPages || loading}
                onClick={() => onPageChange(data.pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#141210] px-3.5 py-2 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40 disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modal Alasan Penolakan (Kustom, Anti-prompt() Browser) */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => !submittingReject && setRejectTarget(null)}
        >
          <div
            className="editorial-card w-full max-w-md rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#F7F3EB]">
                Tolak Transaksi {rejectTarget.kodeTransaksi}
              </h3>
              <button
                type="button"
                disabled={submittingReject}
                onClick={() => setRejectTarget(null)}
                className="rounded-lg p-1 text-[#B3A899] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#B3A899]">
              Catatan ini akan terlihat oleh pendukung saat mengecek struk transaksi.
            </p>

            <form onSubmit={handleConfirmReject} className="mt-4 space-y-4">
              <textarea
                rows={3}
                maxLength={250}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Nominal transfer kurang dari total suara, atau gambar bukti buram."
                className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB] placeholder:text-[#B3A899]/50"
              />
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submittingReject}
                  onClick={() => setRejectTarget(null)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#F7F3EB]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReject}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                >
                  {submittingReject && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Konfirmasi Tolak</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
