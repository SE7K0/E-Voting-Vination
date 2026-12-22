"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownTimerProps {
  deadlineIso: string;
  serverTimeIso?: string;
  onExpired?: () => void;
}

interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function calculateRemaining(targetMs: number, clockOffsetMs: number): Remaining {
  const now = Date.now() + clockOffsetMs;
  const diff = targetMs - now;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function CountdownTimer({ deadlineIso, serverTimeIso, onExpired }: CountdownTimerProps) {
  const targetMs = deadlineIso ? new Date(deadlineIso).getTime() : NaN;
  const serverOffsetMs = serverTimeIso ? new Date(serverTimeIso).getTime() - Date.now() : 0;
  const safeOffset = Number.isFinite(serverOffsetMs) ? serverOffsetMs : 0;

  const [remaining, setRemaining] = useState<Remaining | null>(() => {
    if (!Number.isFinite(targetMs)) return null;
    return calculateRemaining(targetMs, safeOffset);
  });

  useEffect(() => {
    if (!Number.isFinite(targetMs)) {
      setRemaining(null);
      return;
    }

    let firedExpired = false;
    const tick = () => {
      const next = calculateRemaining(targetMs, safeOffset);
      setRemaining(next);
      if (next.expired && !firedExpired) {
        firedExpired = true;
        onExpired?.();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [targetMs, safeOffset, onExpired]);

  if (!remaining) return null;

  if (remaining.expired) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-[#B91C1C]/40 bg-[#B91C1C]/15 px-3.5 py-2 text-xs font-semibold text-[#FCA5A5]">
        <Clock className="h-4 w-4" />
        <span>Batas waktu voting telah berakhir</span>
      </div>
    );
  }

  const units = [
    { label: "Hari", value: pad2(remaining.days) },
    { label: "Jam", value: pad2(remaining.hours) },
    { label: "Menit", value: pad2(remaining.minutes) },
    { label: "Detik", value: pad2(remaining.seconds) },
  ];

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#D4AF37]/25 bg-[#161310]/90 px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 pr-1 text-[11px] font-semibold uppercase tracking-wider text-[#E8C96D]">
        <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
        <span>Sisa Waktu</span>
      </div>
      <div className="flex items-center gap-1.5">
        {units.map((u, idx) => (
          <React.Fragment key={u.label}>
            <div className="flex min-w-[3.1rem] flex-col items-center rounded-lg border border-white/10 bg-[#0B0A09] px-2 py-1">
              <span className="font-mono-tabular text-sm font-bold text-[#F7F3EB] sm:text-base">
                {u.value}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-[#B3A899]">{u.label}</span>
            </div>
            {idx < units.length - 1 && (
              <span className="font-mono-tabular text-xs font-bold text-[#D4AF37]/60">:</span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
