"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Info, Loader2, PlayCircle, X } from "lucide-react";
import { parseVideoSource } from "@/lib/format";

interface VideoModalProps {
  videoUrl: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

export function VideoModal({ videoUrl, title, subtitle, onClose }: VideoModalProps) {
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    setIframeLoaded(false);
  }, [videoUrl]);

  useEffect(() => {
    if (!videoUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [videoUrl, onClose]);

  if (!videoUrl) return null;
  const parsed = parseVideoSource(videoUrl);
  if (!parsed) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || "Pemutar Video Karya"}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="editorial-card flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/20 px-5 py-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B91C1C]/40 bg-[#B91C1C]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#FCA5A5]">
              <PlayCircle className="h-3.5 w-3.5" />
              {parsed.label}
            </span>
            {title && (
              <h3 className="font-display mt-1.5 text-lg font-semibold text-[#F7F3EB] sm:text-xl">
                {title}
              </h3>
            )}
            {subtitle && <p className="text-xs text-[#B3A899]">{subtitle}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#B3A899] hover:border-[#D4AF37]/40 hover:text-[#F7F3EB]"
            aria-label="Tutup modal video"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {parsed.directVideoUrl ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#D4AF37]/20 bg-black">
              <video
                src={parsed.directVideoUrl}
                controls
                autoPlay
                playsInline
                className="h-full w-full"
              />
            </div>
          ) : parsed.embedUrl ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#D4AF37]/25 bg-[#080706]">
              {!iframeLoaded && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0B0A09] text-xs text-[#B3A899]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#D4AF37]" />
                  <span>Memuat pemutar video {parsed.label}...</span>
                </div>
              )}
              <iframe
                src={parsed.embedUrl}
                title={title || "Video News Presenter"}
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="no-referrer"
                onLoad={() => setIframeLoaded(true)}
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#D4AF37]/20 bg-[#141210] px-6 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#E8C96D]">
                <PlayCircle className="h-7 w-7" />
              </div>
              <h4 className="font-display mt-4 text-lg font-semibold text-[#F7F3EB]">
                Tonton Video di {parsed.label}
              </h4>
              <p className="mt-2 max-w-md text-sm text-[#B3A899]">
                Platform {parsed.label} menampilkan video terbaik langsung melalui aplikasi atau tab resmi mereka.
              </p>
              <a
                href={parsed.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DC2626]"
              >
                <span>Buka {parsed.label} Sekarang</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          )}

          {parsed.platform === "gdrive" && (
            <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#D4AF37]/20 bg-[#141210] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#B3A899]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <span>
                Video diputar langsung dari Google Drive. Jika pemutar tidak tampil di perangkat Anda, gunakan tombol{" "}
                <strong className="text-[#E8C96D]">Buka di Google Drive</strong> di kanan bawah.
              </span>
            </div>
          )}

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B3A899]">
            <span className="max-w-full break-all opacity-75 sm:max-w-[70%]">{parsed.originalUrl}</span>
            <a
              href={parsed.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1.5 font-medium text-[#E8C96D] hover:bg-[#D4AF37]/20"
            >
              <span>{parsed.platform === "gdrive" ? "Buka di Google Drive" : "Buka Tautan Asli"}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
