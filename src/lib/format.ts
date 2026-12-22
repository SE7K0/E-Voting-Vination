export function formatRupiah(value: number, showSign = false): string {
  const num = Number(value) || 0;
  const isNegative = num < 0;
  const absFormatted = Math.round(Math.abs(num))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (isNegative) return `-Rp${absFormatted}`;
  if (showSign && num > 0) return `+Rp${absFormatted}`;
  return `Rp${absFormatted}`;
}

export function formatShortRupiah(value: number): string {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${(abs / 1_000).toFixed(0)}rb`;
  }
  return `${sign}Rp${Math.round(abs)}`;
}

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const BULAN_SINGKAT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateTimeTable(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "-";
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}

export function formatPrintedTimestamp(date = new Date()): string {
  return `${date.getDate()} ${BULAN_ID[date.getMonth()]} ${date.getFullYear()}, ${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`;
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const clean = dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr;
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getDate()} ${BULAN_SINGKAT_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split("-");
  if (parts.length !== 2) return monthKey;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${BULAN_ID[monthIdx]} ${year}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

export function getCurrentPeriodCode(): string {
  const now = new Date();
  return `${now.getFullYear()}${pad2(now.getMonth() + 1)}`;
}

export function getLocalDateInputValue(date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getLocalDateTimeInputValue(date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function getDaysDiffFromToday(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const clean = dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr;
  const target = new Date(clean);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDueBadgeText(daysDiff: number): string {
  if (daysDiff < 0) return `Terlambat ${Math.abs(daysDiff)} hari`;
  if (daysDiff === 0) return "Jatuh tempo hari ini";
  if (daysDiff === 1) return "Besok";
  return `${daysDiff} hari lagi`;
}

export function sanitizeSingleLine(text: string): string {
  return String(text || "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function parseNumericInput(raw: string | number): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw || "").replace(/[^\d.-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}
