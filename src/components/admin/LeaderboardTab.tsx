"use client";

import React from "react";
import { Download, Eye, EyeOff, Loader2, Trophy } from "lucide-react";
import type { LeaderboardSection } from "@/lib/types";
import { formatNumber, formatRupiah, normalizeImageUrl } from "@/lib/format";

interface LeaderboardTabProps {
  sections: LeaderboardSection[];
  leaderboardVisible: boolean;
  togglingVisibility: boolean;
  onToggleVisibility: () => void;
}

export function LeaderboardTab({
  sections,
  leaderboardVisible,
  togglingVisibility,
  onToggleVisibility,
}: LeaderboardTabProps) {
  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="editorial-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                leaderboardVisible
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E8C96D]"
              }`}
            >
              {leaderboardVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{leaderboardVisible ? "Publik: TAMPIL" : "Publik: DISEMBUNYIKAN (MASKED)"}</span>
            </span>
          </div>
          <h2 className="font-display mt-2 text-xl font-bold text-[#F7F3EB]">
            Klasemen Asli Real-Time (Khusus Panitia)
          </h2>
          <p className="mt-1 text-xs text-[#B3A899]">
            Angka di bawah ini selalu menampilkan perolehan suara sah yang sebenarnya, meskipun klasemen publik sedang disembunyikan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={togglingVisibility}
            onClick={onToggleVisibility}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold sm:text-sm ${
              leaderboardVisible
                ? "border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#E8C96D] hover:bg-[#D4AF37]/25"
                : "bg-[#D4AF37] text-[#0B0A09] hover:bg-[#E8C96D]"
            } disabled:opacity-50`}
          >
            {togglingVisibility ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : leaderboardVisible ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            <span>
              {leaderboardVisible ? "Sembunyikan Skor Publik" : "Tampilkan Skor ke Publik"}
            </span>
          </button>

          <a
            href="/api/admin/export?type=leaderboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#F7F3EB] hover:border-[#D4AF37]/40 hover:bg-white/10 sm:text-sm"
          >
            <Download className="h-4 w-4 text-[#E8C96D]" />
            <span>CSV Klasemen</span>
          </a>
        </div>
      </div>

      {/* Category Tables */}
      {sections.length === 0 ? (
        <div className="editorial-card rounded-2xl p-8 text-center text-sm text-[#B3A899]">
          Belum ada kategori atau kandidat terdaftar.
        </div>
      ) : (
        <div className="space-y-6">
          {sections.map((section) => (
            <div key={section.kategoriId} className="editorial-card overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF37]/20 bg-[#141210] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <Trophy className="h-4 w-4 text-[#D4AF37]" />
                  <h3 className="font-display text-lg font-bold text-[#F7F3EB]">
                    {section.kategoriNama}
                  </h3>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#E8C96D]">
                  Total: {formatNumber(section.totalVotesCategory)} suara sah
                </span>
              </div>

              {section.entries.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-[#B3A899]">
                  Belum ada kandidat aktif di kategori ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="fluid-table w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#0F0D0B] text-[11px] uppercase tracking-wider text-[#B3A899]">
                        <th className="px-4 py-3">Rank</th>
                        <th className="px-4 py-3">Kandidat & Karya</th>
                        <th className="px-4 py-3 text-right">Suara Sah</th>
                        <th className="px-4 py-3 text-right">Persen</th>
                        <th className="px-4 py-3 text-right">Dana Sah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {section.entries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3.5 align-middle">
                            <span
                              className={`font-mono-tabular inline-flex min-w-[2rem] justify-center rounded-lg px-2 py-1 font-bold ${
                                entry.rank === 1
                                  ? "bg-[#D4AF37] text-[#0B0A09]"
                                  : entry.rank === 2
                                    ? "bg-slate-200/15 text-slate-200"
                                    : entry.rank === 3
                                      ? "bg-amber-700/25 text-amber-300"
                                      : "bg-white/5 text-[#B3A899]"
                              }`}
                            >
                              #{entry.rank}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <div className="flex items-center gap-3">
                              <div className="hidden h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#0B0A09] sm:block">
                                {entry.fotoUrl ? (
                                  <img
                                    src={normalizeImageUrl(entry.fotoUrl)}
                                    alt={entry.nama}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center font-mono-tabular text-[10px] text-[#E8C96D]">
                                    #{entry.nomorUrut}
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="font-semibold text-[#F7F3EB]">
                                  {entry.nama}{" "}
                                  <span className="font-mono-tabular text-[#B3A899]">
                                    (No. {entry.nomorUrut})
                                  </span>
                                </p>
                                <p className="text-[11px] text-[#B3A899]">
                                  {entry.judulKarya || entry.asal || "-"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="font-mono-tabular px-4 py-3.5 text-right align-middle font-bold text-[#E8C96D]">
                            {formatNumber(entry.totalVotes)}
                          </td>
                          <td className="font-mono-tabular px-4 py-3.5 text-right align-middle text-[#F7F3EB]">
                            {entry.percentage.toFixed(1)}%
                          </td>
                          <td className="font-mono-tabular px-4 py-3.5 text-right align-middle font-semibold text-emerald-300">
                            {formatRupiah(entry.totalNominal || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
