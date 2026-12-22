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
 * Mengekstrak ID file dari berbagai variasi tautan berbagi Google Drive:
 * - drive.google.com/file/d/<ID>/view?usp=sharing
 * - drive.google.com/file/u/0/d/<ID>/view
 * - drive.google.com/file/d/<ID>/preview
 * - drive.google.com/open?id=<ID>
 * - drive.google.com/uc?id=<ID> atau uc?export=download&id=<ID>
 * - drive.usercontent.google.com/download?id=<ID>
 */
export function extractGoogleDriveFileId(rawUrl?: string | null): string | null {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  const pathMatch = url.match(/drive\.google\.com\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{10,})/i);
  if (pathMatch && pathMatch[1]) {
    return pathMatch[1];
  }

  const queryMatch = url.match(
    /(?:drive\.google\.com\/(?:open|uc|thumbnail)|drive\.usercontent\.google\.com\/download)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i
  );
  if (queryMatch && queryMatch[1]) {
    return queryMatch[1];
  }

  return null;
}

/**
 * Mengonversi tautan berbagi Google Drive menjadi tautan gambar langsung beresolusi tinggi
 * agar tampil utuh di galeri & Lightbox Zoom.
 */
export function normalizeImageUrl(rawUrl?: string | null): string {
  const url = String(rawUrl || "").trim();
  if (!url) return "";

  const driveId = extractGoogleDriveFileId(url);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}=w1600`;
  }

  return url;
}

export interface ParsedVideo {
  platform: "youtube" | "instagram" | "gdrive" | "direct" | "external";
  label: string;
  originalUrl: string;
  embedUrl: string | null;
  directVideoUrl: string | null;
  thumbnailUrl: string | null;
  fileId: string | null;
  canPlayInline: boolean;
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
      directVideoUrl: null,
      thumbnailUrl: `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`,
      fileId: ytMatch[1],
      canPlayInline: true,
    };
  }

  // Instagram Reels / Post
  if (/instagram\.com\/(reel|reels|p|tv)\//i.test(url)) {
    return {
      platform: "instagram",
      label: "Instagram Reels",
      originalUrl: url,
      embedUrl: null,
      directVideoUrl: null,
      thumbnailUrl: null,
      fileId: null,
      canPlayInline: false,
    };
  }

  // Google Drive Video (seluruh format share link)
  const driveId = extractGoogleDriveFileId(url);
  if (driveId) {
    return {
      platform: "gdrive",
      label: "Google Drive",
      originalUrl: url,
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      directVideoUrl: null,
      thumbnailUrl: `https://lh3.googleusercontent.com/d/${driveId}=w1200`,
      fileId: driveId,
      canPlayInline: true,
    };
  }

  // Tautan file video langsung (.mp4 / .webm / .ogg)
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return {
      platform: "direct",
      label: "Video Langsung",
      originalUrl: url,
      embedUrl: null,
      directVideoUrl: url,
      thumbnailUrl: null,
      fileId: null,
      canPlayInline: true,
    };
  }

  return {
    platform: "external",
    label: "Video Karya",
    originalUrl: url,
    embedUrl: null,
    directVideoUrl: null,
    thumbnailUrl: null,
    fileId: null,
    canPlayInline: false,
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
