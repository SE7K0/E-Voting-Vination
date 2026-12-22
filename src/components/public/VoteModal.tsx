"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  X,
  ZoomIn,
} from "lucide-react";
import type { EventSettings, PublicCandidate, ReceiptData } from "@/lib/types";
import { formatNumber, formatRupiah, normalizeImageUrl } from "@/lib/format";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { useToast } from "@/components/ui/ToastProvider";

interface VoteModalProps {
  candidate: PublicCandidate | null;
  settings: EventSettings;
  onClose: () => void;
  onSuccessReceipt: (receipt: ReceiptData) => void;
  onPreviewImage: (url: string, title: string) => void;
}

export function VoteModal({
  candidate,
  settings,
  onClose,
  onSuccessReceipt,
  onPreviewImage,
}: VoteModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [votes, setVotes] = useState<number>(settings.quickVoteOptions[0] || 1);
  const [votesInput, setVotesInput] = useState<string>(String(settings.quickVoteOptions[0] || 1));
  const [namaVoter, setNamaVoter] = useState("");
  const [isAnonim, setIsAnonim] = useState(false);
  const [noWhatsApp, setNoWhatsApp] = useState("");
  const [pesanDukungan, setPesanDukungan] = useState("");
  const [buktiBase64, setBuktiBase64] = useState<string>("");
  const [buktiSizeKb, setBuktiSizeKb] = useState<number>(0);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  useEffect(() => {
    if (!candidate) return;
    const initial = settings.quickVoteOptions[0] || 1;
    setVotes(initial);
    setVotesInput(String(initial));
    setNamaVoter("");
    setIsAnonim(false);
    setNoWhatsApp("");
    setPesanDukungan("");
    setBuktiBase64("");
    setBuktiSizeKb(0);
    setReceipt(null);
    setSubmitting(false);
  }, [candidate, settings.quickVoteOptions]);

  useEffect(() => {
    if (!candidate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [candidate, submitting, onClose]);

  if (!candidate) return null;

  const maxVotes = settings.maxVotePerTx > 0 ? settings.maxVotePerTx : 999999;
  const totalNominal = votes * settings.pricePerVote;
  const qrisSrc = normalizeImageUrl(settings.qrisImageUrl);

  const applyVotes = (nextVal: number) => {
    const clamped = Math.max(1, Math.min(maxVotes, Math.floor(nextVal)));
    setVotes(clamped);
    setVotesInput(String(clamped));
  };

  const handleManualVotesChange = (raw: string) => {
    const clean = raw.replace(/[^0-9]/g, "");
    setVotesInput(clean);
    const parsed = parseInt(clean, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      setVotes(Math.min(maxVotes, parsed));
    }
  };

  const handleManualVotesBlur = () => {
    const parsed = parseInt(votesInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      applyVotes(1);
    } else {
      applyVotes(parsed);
    }
  };

  const handleCopyAccount = async () => {
    if (!settings.accountNumber) return;
    try {
      await navigator.clipboard.writeText(settings.accountNumber);
      setCopiedAccount(true);
      showToast("Nomor rekening berhasil disalin.", "success");
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      showToast("Gagal menyalin otomatis. Silakan salin manual.", "error");
    }
  };

  const handleCopyReceiptCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedReceipt(true);
      showToast("Kode transaksi disalin! Simpan untuk cek status verifikasi.", "success");
      setTimeout(() => setCopiedReceipt(false), 2500);
    } catch {
      showToast("Gagal menyalin kode transaksi.", "error");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const { dataUrl, sizeKb } = await compressImageToDataUrl(file, {
        maxDimension: 1280,
        quality: 0.8,
      });
      setBuktiBase64(dataUrl);
      setBuktiSizeKb(sizeKb);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memproses foto bukti bayar.", "error");
      setBuktiBase64("");
      setBuktiSizeKb(0);
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (!settings.votingOpen) {
      showToast("Voting saat ini sedang ditutup oleh panitia.", "error");
      return;
    }
    if (namaVoter.trim().length < 2) {
      showToast("Nama pendukung wajib diisi minimal 2 karakter.", "error");
      return;
    }
    const digits = noWhatsApp.replace(/[^0-9]/g, "");
    if (digits.length < 9 || digits.length > 16) {
      showToast("Masukkan nomor WhatsApp yang valid (contoh: 08123456789).", "error");
      return;
    }
    if (votes < 1) {
      showToast("Jumlah suara minimal 1.", "error");
      return;
    }
    if (!buktiBase64) {
      showToast("Unggah foto bukti transfer/QRIS terlebih dahulu.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kandidatId: candidate.id,
          namaVoter: namaVoter.trim(),
          isAnonim,
          noWhatsApp: noWhatsApp.trim(),
          pesanDukungan: pesanDukungan.trim(),
          jumlahVote: votes,
          buktiBase64,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; data?: ReceiptData; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal mengirim transaksi vote.");
      }

      setReceipt(json.data);
      onSuccessReceipt(json.data);
      showToast("Bukti bayar diterima! Simpan kode transaksi Anda.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan saat mengirim vote.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Dukung ${candidate.nama}`}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="editorial-card flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Kandidat */}
        <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/20 bg-[#141210] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#D4AF37]/30 bg-[#0B0A09]">
              {candidate.fotoUrl ? (
                <img
                  src={normalizeImageUrl(candidate.fotoUrl)}
                  alt={candidate.nama}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono-tabular text-xs text-[#E8C96D]">
                  #{candidate.nomorUrut}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#E8C96D]">
                  No. {candidate.nomorUrut}
                </span>
                <span className="text-xs text-[#B3A899]">{candidate.kategoriNama}</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F7F3EB]">
                {candidate.nama}
              </h3>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB] disabled:opacity-40"
            aria-label="Tutup modal vote"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {receipt ? (
            /* Struk Digital Sementara Setelah Submit */
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#161310] p-5 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E8C96D]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h4 className="font-display mt-3 text-2xl font-semibold text-[#F7F3EB]">
                  Dukungan Berhasil Dikirim
                </h4>
                <p className="mt-1.5 text-sm text-[#B3A899]">
                  Bukti pembayaran Anda sedang dalam antrean verifikasi panitia. Simpan kode transaksi berikut untuk memantau statusnya.
                </p>

                <div className="mt-5 flex flex-col items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#0B0A09] px-4 py-3.5 sm:flex-row sm:justify-between">
                  <div className="text-center sm:text-left">
                    <span className="block text-[10px] uppercase tracking-widest text-[#B3A899]">
                      Kode Transaksi Resmi
                    </span>
                    <span className="font-mono-tabular text-lg font-bold tracking-wider text-[#E8C96D] sm:text-xl">
                      {receipt.kodeTransaksi}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyReceiptCode(receipt.kodeTransaksi)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B0A09] hover:bg-[#E8C96D]"
                  >
                    {copiedReceipt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedReceipt ? "Tersalin" : "Salin Kode"}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#141210] p-4 text-sm">
                <div className="grid grid-cols-2 gap-y-2.5 text-xs sm:text-sm">
                  <span className="text-[#B3A899]">Status</span>
                  <span className="text-right font-semibold text-[#E8C96D]">MENUNGGU VERIFIKASI</span>
                  <span className="text-[#B3A899]">Kandidat</span>
                  <span className="text-right font-medium text-[#F7F3EB]">{receipt.namaKandidat}</span>
                  <span className="text-[#B3A899]">Jumlah Suara</span>
                  <span className="font-mono-tabular text-right font-semibold text-[#F7F3EB]">
                    {formatNumber(receipt.jumlahVote)} suara
                  </span>
                  <span className="text-[#B3A899]">Total Transfer</span>
                  <span className="font-mono-tabular text-right font-bold text-[#E8C96D]">
                    {formatRupiah(receipt.totalNominal)}
                  </span>
                  <span className="text-[#B3A899]">Waktu WIB</span>
                  <span className="font-mono-tabular text-right text-[#F7F3EB]">{receipt.waktuTransaksi}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl bg-[#B91C1C] px-5 py-3 text-sm font-semibold text-white hover:bg-[#DC2626] sm:w-auto"
                >
                  Selesai & Kembali ke Halaman Utama
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* 1. Pilih Jumlah Suara & Skema Harga Fleksibel */}
              <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#141210] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#E8C96D]">
                    1. Tentukan Jumlah Suara
                  </label>
                  <span className="font-mono-tabular text-xs text-[#B3A899]">
                    {formatRupiah(settings.pricePerVote)} / suara
                  </span>
                </div>

                {/* Tombol Cepat (dinamis dari Pengaturan Admin) */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {settings.quickVoteOptions.map((opt) => {
                    const active = votes === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => applyVotes(opt)}
                        className={`font-mono-tabular rounded-xl border px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                          active
                            ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09] shadow-lg"
                            : "border-white/10 bg-[#0B0A09] text-[#F7F3EB] hover:border-[#D4AF37]/50"
                        }`}
                      >
                        +{formatNumber(opt)}
                      </button>
                    );
                  })}
                </div>

                {/* Input Bebas (+/-) */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => applyVotes(votes - 1)}
                      disabled={votes <= 1}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#0B0A09] text-[#F7F3EB] hover:border-[#D4AF37]/50 disabled:opacity-40"
                      aria-label="Kurangi 1 suara"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={votesInput}
                      onChange={(e) => handleManualVotesChange(e.target.value)}
                      onBlur={handleManualVotesBlur}
                      className="font-mono-tabular h-10 w-24 rounded-xl border border-[#D4AF37]/30 bg-[#0B0A09] px-3 text-center text-base font-bold text-[#F7F3EB]"
                      aria-label="Jumlah suara"
                    />
                    <button
                      type="button"
                      onClick={() => applyVotes(votes + 1)}
                      disabled={votes >= maxVotes}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#0B0A09] text-[#F7F3EB] hover:border-[#D4AF37]/50 disabled:opacity-40"
                      aria-label="Tambah 1 suara"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="text-right">
                    <span className="block text-[11px] uppercase tracking-wider text-[#B3A899]">
                      Total Pembayaran
                    </span>
                    <span className="font-mono-tabular text-xl font-bold text-[#E8C96D] sm:text-2xl">
                      {formatRupiah(totalNominal)}
                    </span>
                  </div>
                </div>
                {settings.maxVotePerTx > 0 && (
                  <p className="mt-2 text-[11px] text-[#B3A899]">
                    Batas maksimal per transaksi: <span className="font-mono-tabular text-[#F7F3EB]">{formatNumber(settings.maxVotePerTx)}</span> suara.
                  </p>
                )}
              </div>

              {/* 2. Informasi QRIS & Transfer Bank */}
              <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#141210] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E8C96D]">
                  <QrCode className="h-4 w-4" />
                  <span>2. Lakukan Pembayaran Sesuai Nominal</span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-12">
                  {qrisSrc && (
                    <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#0B0A09] p-3 sm:col-span-5">
                      <button
                        type="button"
                        onClick={() => onPreviewImage(qrisSrc, "QRIS Resmi Vination 5")}
                        className="group relative overflow-hidden rounded-lg bg-white p-1.5"
                        title="Klik untuk memperbesar QRIS"
                      >
                        <img
                          src={qrisSrc}
                          alt="QRIS Vination 5"
                          className="h-36 w-36 object-contain"
                        />
                        <span className="absolute right-1 bottom-1 rounded-md bg-black/75 p-1 text-white opacity-90 group-hover:bg-[#D4AF37] group-hover:text-black">
                          <ZoomIn className="h-3.5 w-3.5" />
                        </span>
                      </button>
                      <a
                        href={qrisSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        download="QRIS-Vination-5.jpg"
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#E8C96D] hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Buka / Unduh QRIS</span>
                      </a>
                    </div>
                  )}

                  <div
                    className={`flex flex-col justify-between rounded-xl border border-white/10 bg-[#0B0A09] p-3.5 ${
                      qrisSrc ? "sm:col-span-7" : "sm:col-span-12"
                    }`}
                  >
                    <div className="space-y-2 text-xs sm:text-sm">
                      <div>
                        <span className="block text-[11px] text-[#B3A899]">Metode / Bank</span>
                        <span className="font-semibold text-[#F7F3EB]">{settings.bankName || "-"}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#B3A899]">Nomor Rekening / E-Wallet</span>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-base font-bold text-[#E8C96D]">
                            {settings.accountNumber || "-"}
                          </span>
                          {settings.accountNumber && (
                            <button
                              type="button"
                              onClick={handleCopyAccount}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-medium text-[#E8C96D] hover:bg-[#D4AF37]/20"
                            >
                              {copiedAccount ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              <span>{copiedAccount ? "Disalin" : "Salin"}</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#B3A899]">Atas Nama</span>
                        <span className="font-medium text-[#F7F3EB]">{settings.accountHolder || "-"}</span>
                      </div>
                    </div>

                    <div className="mt-3 rounded-lg border border-[#D4AF37]/20 bg-[#D4AF37]/10 px-3 py-2 text-xs text-[#E8C96D]">
                      Transfer tepat sebesar{" "}
                      <strong className="font-mono-tabular">{formatRupiah(totalNominal)}</strong> lalu unggah bukti bayar di bawah.
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Data Pendukung & Upload Bukti Bayar */}
              <div className="space-y-3.5 rounded-2xl border border-[#D4AF37]/20 bg-[#141210] p-4">
                <span className="block text-xs font-semibold uppercase tracking-wider text-[#E8C96D]">
                  3. Identitas Pendukung & Bukti Transfer
                </span>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
                      Nama Pendukung <span className="text-[#F87171]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={namaVoter}
                      onChange={(e) => setNamaVoter(e.target.value)}
                      placeholder="Contoh: Rina Wijaya"
                      className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB] placeholder:text-[#B3A899]/50"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
                      Nomor WhatsApp <span className="text-[#F87171]">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={noWhatsApp}
                      onChange={(e) => setNoWhatsApp(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB] placeholder:font-sans placeholder:text-[#B3A899]/50"
                    />
                    <p className="mt-1 text-[11px] text-[#B3A899]">
                      Dirahasiakan dari publik; hanya untuk konfirmasi panitia bila ada kendala.
                    </p>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#0B0A09]/70 px-3.5 py-2.5 text-xs text-[#F7F3EB] hover:border-[#D4AF37]/35">
                  <input
                    type="checkbox"
                    checked={isAnonim}
                    onChange={(e) => setIsAnonim(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 accent-[#D4AF37]"
                  />
                  <span>Tampilkan nama saya sebagai <strong>Pendukung Anonim</strong> di Wall of Support</span>
                </label>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-[#F7F3EB]">
                      Pesan Dukungan <span className="text-[#B3A899]">(Opsional)</span>
                    </label>
                    <span className="font-mono-tabular text-[11px] text-[#B3A899]">
                      {pesanDukungan.length}/300
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={pesanDukungan}
                    onChange={(e) => setPesanDukungan(e.target.value)}
                    placeholder="Tulis semangat atau apresiasi untuk karya favoritmu..."
                    className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB] placeholder:text-[#B3A899]/50"
                  />
                </div>

                {/* Upload Bukti Pembayaran */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
                    Foto Bukti Pembayaran (QRIS / Transfer) <span className="text-[#F87171]">*</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {buktiBase64 ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/40 bg-[#0B0A09] p-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={buktiBase64}
                          alt="Pratinjau bukti bayar"
                          className="h-14 w-14 rounded-lg border border-white/10 object-cover"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-[#E8C96D]">Bukti siap diunggah</p>
                          <p className="font-mono-tabular text-[#B3A899]">
                            Terkompresi otomatis (~{buktiSizeKb} KB)
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F7F3EB] hover:bg-white/10"
                      >
                        Ganti Foto
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={compressing}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/35 bg-[#0B0A09] px-4 py-6 text-center hover:border-[#D4AF37] hover:bg-[#141210]"
                    >
                      {compressing ? (
                        <Loader2 className="h-6 w-6 animate-spin text-[#E8C96D]" />
                      ) : (
                        <ImagePlus className="h-6 w-6 text-[#D4AF37]" />
                      )}
                      <span className="text-xs font-medium text-[#F7F3EB]">
                        {compressing ? "Memproses & mengompresi gambar..." : "Klik untuk pilih screenshot / foto bukti bayar"}
                      </span>
                      <span className="text-[11px] text-[#B3A899]">Format JPG, PNG, atau WEBP</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-[#B3A899]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                  <span>Suara sah masuk klasemen setelah diverifikasi panitia.</span>
                </div>
                <button
                  type="submit"
                  disabled={submitting || compressing || !settings.votingOpen}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-6 py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Mengirim & Menyimpan Bukti...</span>
                    </>
                  ) : (
                    <span>Kirim {formatNumber(votes)} Suara ({formatRupiah(totalNominal)})</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
