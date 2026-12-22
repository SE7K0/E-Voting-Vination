import type { AdminTransactionItem } from "./types";

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return "Rp " + safe.toLocaleString("id-ID");
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString("id-ID");
}

/**
 * Mengonversi tautan berbagi Google Drive (file/d/ID/view, open?id=ID, uc?id=ID)
 * menjadi tautan gambar langsung beresolusi tinggi agar tampil utuh di galeri & Lightbox Zoom.
 */
export function normalizeImageUrl(rawUrl?: string | null): string {
  const url = String(rawUrl || "").trim();
  if (!url) return "";

  const fileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch && fileMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${fileMatch[1]}=w1600`;
  }

  const queryMatch = url.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (queryMatch && queryMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${queryMatch[1]}=w1600`;
  }

  return url;
}

export interface ParsedVideo {
  platform: "youtube" | "instagram" | "gdrive" | "external";
  label: string;
  originalUrl: string;
  embedUrl: string | null;
}

export function parseVideoSource(rawUrl?: string | null): ParsedVideo | null {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  // YouTube (watch?v=, youtu.be/, shorts/, embed/)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch && ytMatch[1]) {
    return {
      platform: "youtube",
      label: "YouTube",
      originalUrl: url,
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`,
    };
  }

  // Instagram Reels / Post
  if (/instagram\.com\/(reel|reels|p|tv)\//i.test(url)) {
    return {
      platform: "instagram",
      label: "Instagram Reels",
      originalUrl: url,
      embedUrl: null,
    };
  }

  // Google Drive Video
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    return {
      platform: "gdrive",
      label: "Google Drive",
      originalUrl: url,
      embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
    };
  }

  return {
    platform: "external",
    label: "Video Karya",
    originalUrl: url,
    embedUrl: null,
  };
}

/**
 * Membuat tautan 1-klik WhatsApp untuk panitia menghubungi voter terkait verifikasi bukti bayar.
 */
export function buildVoterWhatsAppLink(tx: Pick<
  AdminTransactionItem,
  "noWhatsApp" | "namaVoter" | "kodeTransaksi" | "namaKandidat" | "jumlahVote" | "totalNominal" | "status"
>): string {
  const digits = String(tx.noWhatsApp || "").replace(/[^0-9]/g, "");
  const normalized = digits.startsWith("0") ? "62" + digits.slice(1) : digits.startsWith("8") ? "62" + digits : digits;

  const statusText =
    tx.status === "APPROVED"
      ? "sudah TERVERIFIKASI"
      : tx.status === "REJECTED"
        ? "perlu perbaikan/ditolak"
        : "sedang dalam tahap verifikasi";

  const message =
    `Halo Kak ${tx.namaVoter}, kami dari Panitia E-Voting Vination 5. ` +
    `Terkait transaksi kode ${tx.kodeTransaksi} untuk kandidat ${tx.namaKandidat} ` +
    `(${tx.jumlahVote} suara / ${formatRupiah(tx.totalNominal)}) yang saat ini ${statusText}, ` +
    `izin konfirmasi terkait bukti pembayarannya ya Kak. Terima kasih!`;

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Mengamankan nilai sel CSV dari CSV Formula Injection (=, +, -, @) dan kutipan.
 */
export function escapeCsvCell(value: unknown): string {
  let text = value === undefined || value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}
