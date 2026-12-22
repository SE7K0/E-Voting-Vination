"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Clock,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Lock,
  Save,
  Unlock,
} from "lucide-react";
import type { EventSettings } from "@/lib/types";
import { formatRupiah, normalizeImageUrl } from "@/lib/format";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { useToast } from "@/components/ui/ToastProvider";

interface SettingsTabProps {
  settings: EventSettings;
  onSaved: (updated: EventSettings) => void;
}

/**
 * Konversi ISO deadline (+07:00) ke format datetime-local (YYYY-MM-DDTHH:mm) untuk input browser.
 */
function isoToWibLocalInput(iso?: string): string {
  if (!iso) return "";
  const trimmed = iso.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  if (match && trimmed.includes("+07:00")) {
    return match[1];
  }
  const date = new Date(trimmed);
  if (isNaN(date.getTime())) return "";
  // Geser ke WIB (UTC+7)
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 16);
}

export function SettingsTab({ settings, onSaved }: SettingsTabProps) {
  const { showToast } = useToast();
  const qrisFileRef = useRef<HTMLInputElement | null>(null);

  const [eventName, setEventName] = useState(settings.eventName);
  const [eventSubtitle, setEventSubtitle] = useState(settings.eventSubtitle);
  const [votingOpen, setVotingOpen] = useState(settings.votingOpenManual ?? settings.votingOpen);
  const [deadlineLocal, setDeadlineLocal] = useState(isoToWibLocalInput(settings.deadlineIso));
  const [leaderboardVisible, setLeaderboardVisible] = useState(settings.leaderboardVisible);
  const [pricePerVote, setPricePerVote] = useState(String(settings.pricePerVote));
  const [quickVoteText, setQuickVoteText] = useState(settings.quickVoteOptions.join(", "));
  const [maxVotePerTx, setMaxVotePerTx] = useState(String(settings.maxVotePerTx));
  const [qrisImageUrl, setQrisImageUrl] = useState(settings.qrisImageUrl);
  const [qrisBase64, setQrisBase64] = useState("");
  const [bankName, setBankName] = useState(settings.bankName);
  const [accountNumber, setAccountNumber] = useState(settings.accountNumber);
  const [accountHolder, setAccountHolder] = useState(settings.accountHolder);
  const [compressingQris, setCompressingQris] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEventName(settings.eventName);
    setEventSubtitle(settings.eventSubtitle);
    setVotingOpen(settings.votingOpenManual ?? settings.votingOpen);
    setDeadlineLocal(isoToWibLocalInput(settings.deadlineIso));
    setLeaderboardVisible(settings.leaderboardVisible);
    setPricePerVote(String(settings.pricePerVote));
    setQuickVoteText(settings.quickVoteOptions.join(", "));
    setMaxVotePerTx(String(settings.maxVotePerTx));
    setQrisImageUrl(settings.qrisImageUrl);
    setQrisBase64("");
    setBankName(settings.bankName);
    setAccountNumber(settings.accountNumber);
    setAccountHolder(settings.accountHolder);
  }, [settings]);

  const parsedQuickOptions = quickVoteText
    .split(",")
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  const handleQrisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingQris(true);
    try {
      const { dataUrl, sizeKb } = await compressImageToDataUrl(file, {
        maxDimension: 1200,
        quality: 0.88,
      });
      setQrisBase64(dataUrl);
      showToast(`Gambar QRIS siap diunggah (~${sizeKb} KB). Klik Simpan Pengaturan.`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memproses gambar QRIS.", "error");
    } finally {
      setCompressingQris(false);
    }
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;

    const parsedPrice = parseInt(pricePerVote, 10);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 100) {
      showToast("Harga per vote minimal Rp 100.", "error");
      return;
    }
    if (parsedQuickOptions.length === 0) {
      showToast("Isi minimal 1 angka tombol cepat vote (contoh: 1, 5, 10, 25, 50).", "error");
      return;
    }

    const deadlineIso = deadlineLocal ? `${deadlineLocal}:00+07:00` : "";

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: eventName.trim() || "Vination 5",
          eventSubtitle: eventSubtitle.trim(),
          votingOpen,
          deadlineIso,
          leaderboardVisible,
          pricePerVote: parsedPrice,
          quickVoteOptions: parsedQuickOptions,
          maxVotePerTx: Math.max(0, parseInt(maxVotePerTx, 10) || 0),
          qrisImageUrl: qrisImageUrl.trim(),
          qrisBase64,
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
          accountHolder: accountHolder.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; data?: EventSettings; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal menyimpan pengaturan.");
      }

      setQrisBase64("");
      onSaved(json.data);
      showToast("Seluruh pengaturan event berhasil disimpan & aktif di publik.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* 1. Sakelar Utama Event & Countdown */}
      <div className="editorial-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#F7F3EB]">Kontrol Voting & Klasemen</h2>
        <p className="mt-1 text-xs text-[#B3A899]">
          Atur status buka/tutup voting, countdown batas waktu, dan kerahasiaan leaderboard publik.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Toggle Voting Open/Close */}
          <button
            type="button"
            onClick={() => setVotingOpen((v) => !v)}
            className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left ${
              votingOpen
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-[#B91C1C]/45 bg-[#B91C1C]/10"
            }`}
          >
            <div>
              <span className="flex items-center gap-2 text-sm font-bold text-[#F7F3EB]">
                {votingOpen ? (
                  <Unlock className="h-4 w-4 text-emerald-300" />
                ) : (
                  <Lock className="h-4 w-4 text-[#FCA5A5]" />
                )}
                <span>Status Voting: {votingOpen ? "DIBUKA" : "DITUTUP"}</span>
              </span>
              <span className="mt-1 block text-xs text-[#B3A899]">
                {votingOpen
                  ? "Publik dapat mengirim dukungan & bukti transfer."
                  : "Tombol vote dikunci & server menolak kiriman baru."}
              </span>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                votingOpen ? "bg-emerald-500 text-black" : "bg-[#B91C1C] text-white"
              }`}
            >
              {votingOpen ? "ON" : "OFF"}
            </span>
          </button>

          {/* Toggle Show/Hide Leaderboard */}
          <button
            type="button"
            onClick={() => setLeaderboardVisible((v) => !v)}
            className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left ${
              leaderboardVisible
                ? "border-[#D4AF37]/40 bg-[#D4AF37]/10"
                : "border-white/15 bg-[#0B0A09]"
            }`}
          >
            <div>
              <span className="flex items-center gap-2 text-sm font-bold text-[#F7F3EB]">
                {leaderboardVisible ? (
                  <Eye className="h-4 w-4 text-[#E8C96D]" />
                ) : (
                  <EyeOff className="h-4 w-4 text-[#B3A899]" />
                )}
                <span>Leaderboard Publik: {leaderboardVisible ? "TAMPIL" : "DISEMBUNYIKAN"}</span>
              </span>
              <span className="mt-1 block text-xs text-[#B3A899]">
                {leaderboardVisible
                  ? "Peringkat & jumlah suara terlihat di halaman publik."
                  : "Skor disamarkan di backend; hanya terlihat di /admin."}
              </span>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                leaderboardVisible ? "bg-[#D4AF37] text-[#0B0A09]" : "bg-white/15 text-[#F7F3EB]"
              }`}
            >
              {leaderboardVisible ? "SHOW" : "HIDE"}
            </span>
          </button>
        </div>

        {/* Countdown Deadline WIB */}
        <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0A09] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#E8C96D]">
              <Clock className="h-4 w-4" />
              <span>Batas Waktu Voting / Countdown Deadline (WIB)</span>
            </label>
            {deadlineLocal && (
              <button
                type="button"
                onClick={() => setDeadlineLocal("")}
                className="text-xs text-[#FCA5A5] hover:underline"
              >
                Kosongkan Batas Waktu
              </button>
            )}
          </div>
          <input
            type="datetime-local"
            value={deadlineLocal}
            onChange={(e) => setDeadlineLocal(e.target.value)}
            className="font-mono-tabular mt-2 w-full rounded-xl border border-white/15 bg-[#141210] px-3.5 py-2.5 text-sm text-[#F7F3EB] sm:max-w-sm"
          />
          <p className="mt-1.5 text-[11px] text-[#B3A899]">
            Jika diisi, hitung mundur otomatis muncul di halaman publik dan voting otomatis terkunci saat waktu habis. Kosongkan jika tanpa batas waktu.
          </p>
        </div>
      </div>

      {/* 2. Skema Harga Fleksibel & Tombol Cepat */}
      <div className="editorial-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#F7F3EB]">Skema Harga & Tombol Cepat Vote</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
              Harga per 1 Suara (Rp)
            </label>
            <input
              type="number"
              min={100}
              step={100}
              value={pricePerVote}
              onChange={(e) => setPricePerVote(e.target.value)}
              className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#E8C96D]"
            />
            <p className="mt-1 text-[11px] text-[#B3A899]">
              Pratinjau: {formatRupiah(parseInt(pricePerVote, 10) || 0)} / suara
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
              Tombol Cepat (pisahkan koma)
            </label>
            <input
              type="text"
              value={quickVoteText}
              onChange={(e) => setQuickVoteText(e.target.value)}
              placeholder="1, 5, 10, 25, 50"
              className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {parsedQuickOptions.map((n) => (
                <span
                  key={n}
                  className="font-mono-tabular rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] text-[#E8C96D]"
                >
                  +{n}
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">
              Maksimal Suara / Transaksi
            </label>
            <input
              type="number"
              min={0}
              value={maxVotePerTx}
              onChange={(e) => setMaxVotePerTx(e.target.value)}
              className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
            <p className="mt-1 text-[11px] text-[#B3A899]">Isi 0 jika tanpa batas maksimal.</p>
          </div>
        </div>
      </div>

      {/* 3. Informasi QRIS & Rekening Panitia */}
      <div className="editorial-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#F7F3EB]">QRIS Statis & Rekening Pembayaran</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Nama Bank / E-Wallet</label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Contoh: BCA / Mandiri / QRIS"
              className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Nomor Rekening</label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="1234567890"
              className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Atas Nama</label>
            <input
              type="text"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="Bendahara Vination 5"
              className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0A09] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#E8C96D]">
              Gambar QRIS Statis (Upload ke Drive atau Tempel Link)
            </label>
            <input
              ref={qrisFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleQrisUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={compressingQris}
              onClick={() => qrisFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/25"
            >
              {compressingQris ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              <span>Upload Gambar QRIS</span>
            </button>
          </div>
          <input
            type="url"
            value={qrisImageUrl}
            onChange={(e) => {
              setQrisImageUrl(e.target.value);
              setQrisBase64("");
            }}
            placeholder="Atau tempel URL gambar QRIS / link Google Drive..."
            className="mt-2.5 w-full rounded-xl border border-white/15 bg-[#141210] px-3.5 py-2 text-xs text-[#F7F3EB]"
          />
          {(qrisBase64 || qrisImageUrl) && (
            <div className="mt-3 flex items-center gap-3">
              <img
                src={qrisBase64 || normalizeImageUrl(qrisImageUrl)}
                alt="Pratinjau QRIS"
                className="h-24 w-24 rounded-lg bg-white p-1 object-contain"
              />
              <span className="text-xs text-[#B3A899]">
                {qrisBase64
                  ? "QRIS baru akan diunggah ke Google Drive ketika tombol Simpan Pengaturan diklik."
                  : "QRIS aktif yang ditampilkan di modal pembayaran publik."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 4. Identitas Event & Rekap CSV */}
      <div className="editorial-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#F7F3EB]">Identitas Event & Rekap Data</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Nama Event / Web</label>
            <input
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Subjudul / Tagline</label>
            <input
              type="text"
              value={eventSubtitle}
              onChange={(e) => setEventSubtitle(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/admin/export?type=transactions"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#F7F3EB] hover:border-[#D4AF37]/40"
            >
              <Download className="h-4 w-4 text-[#E8C96D]" />
              <span>Rekap Transaksi (.csv)</span>
            </a>
            <a
              href="/api/admin/export?type=leaderboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#F7F3EB] hover:border-[#D4AF37]/40"
            >
              <Download className="h-4 w-4 text-[#E8C96D]" />
              <span>Rekap Klasemen (.csv)</span>
            </a>
          </div>

          <button
            type="submit"
            disabled={saving || compressingQris}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-[#0B0A09] shadow-lg hover:bg-[#E8C96D] disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Simpan Semua Pengaturan</span>
          </button>
        </div>
      </div>
    </form>
  );
}
