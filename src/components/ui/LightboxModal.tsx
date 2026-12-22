"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { normalizeImageUrl } from "@/lib/format";

interface LightboxModalProps {
  imageUrl: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

export function LightboxModal({ imageUrl, title, subtitle, onClose }: LightboxModalProps) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    setScale(1);
  }, [imageUrl]);

  useEffect(() => {
    if (!imageUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))));
      if (e.key === "-") setScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))));
      if (e.key === "0") setScale(1);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  const resolvedUrl = normalizeImageUrl(imageUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || "Pratinjau Gambar Penuh"}
      className="fixed inset-0 z-[85] flex flex-col bg-[#080706]/95 backdrop-blur-md"
      onClick={onClose}
    >
      {/* Top Editorial Toolbar */}
      <div
        className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/20 bg-[#12100E]/95 px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          {title && (
            <h3 className="font-display text-base font-semibold text-[#F7F3EB] sm:text-lg">
              {title}
            </h3>
          )}
          {subtitle && <p className="text-xs text-[#B3A899]">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#F7F3EB] hover:border-[#D4AF37]/50 hover:bg-white/10"
            title="Perkecil (-)"
            aria-label="Perkecil gambar"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="font-mono-tabular hidden min-w-[3.2rem] text-center text-xs text-[#E8C96D] sm:inline-block">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#F7F3EB] hover:border-[#D4AF37]/50 hover:bg-white/10"
            title="Perbesar (+)"
            aria-label="Perbesar gambar"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setScale(1)}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#F7F3EB] hover:border-[#D4AF37]/50 hover:bg-white/10"
            title="Reset ukuran (0)"
            aria-label="Reset zoom"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-2 text-[#E8C96D] hover:bg-[#D4AF37]/20"
            title="Buka tab baru"
            aria-label="Buka gambar asli di tab baru"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg border border-[#B91C1C]/40 bg-[#B91C1C]/20 p-2 text-[#FCA5A5] hover:bg-[#B91C1C] hover:text-white"
            aria-label="Tutup Lightbox"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Full Uncropped Viewport */}
      <div
        className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
        onClick={onClose}
      >
        <img
          src={resolvedUrl}
          alt={title || "Foto karya ukuran penuh"}
          onClick={(e) => {
            e.stopPropagation();
            setScale((s) => (s > 1 ? 1 : 1.75));
          }}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: "center center",
          }}
          className="max-h-[82vh] max-w-full cursor-zoom-in rounded-lg object-contain shadow-2xl transition-transform duration-200"
        />
      </div>

      <div className="border-t border-white/5 bg-[#12100E]/80 px-4 py-2 text-center text-[11px] text-[#B3A899]">
        Klik foto untuk zoom cepat atau tekan tombol <span className="font-mono-tabular text-[#E8C96D]">ESC</span> untuk menutup. Foto ditampilkan penuh tanpa pemotongan rasio.
      </div>
    </div>
  );
}
