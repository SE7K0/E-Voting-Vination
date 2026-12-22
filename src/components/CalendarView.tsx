"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import type { CalendarEvent, CalendarEventType } from "@/types/monetra";
import {
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  getLocalDateInputValue,
  parseNumericInput,
} from "@/lib/format";
import { monetraCache } from "@/lib/cache";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface DebtDueItem {
  id: string;
  code: string;
  type: "debt" | "receivable";
  personname: string;
  remaining: number;
  duedate: string;
  status: string;
  note: string;
}

interface CalendarPayload {
  events: CalendarEvent[];
  debtDueItems: DebtDueItem[];
}

interface CalendarViewProps {
  nextKldCode: string;
  refreshToken: number;
  onMutated: () => void;
}

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function CalendarView({
  nextKldCode,
  refreshToken,
  onMutated,
}: CalendarViewProps) {
  const { showToast, confirmAction } = useToast();

  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [selectedDate, setSelectedDate] = useState(getLocalDateInputValue());
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState(getLocalDateInputValue());
  const [eventType, setEventType] = useState<CalendarEventType>("bill");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchCalendar = useCallback(async () => {
    const cacheKey = `calendar:${monthKey}`;
    const cached = monetraCache.get<CalendarPayload>(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/calendar?month=${encodeURIComponent(monthKey)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat kalender.");
      monetraCache.set(cacheKey, json);
      setData(json);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat kalender.", "error");
    } finally {
      setLoading(false);
    }
  }, [monthKey, showToast]);

  useEffect(() => {
    void fetchCalendar();
  }, [fetchCalendar, refreshToken]);

  const shiftMonth = (delta: number) => {
    const [y, m] = monthKey.split("-").map(Number);
    const next = new Date(y, m - 1 + delta, 1);
    const nextMon = next.getMonth() + 1;
    setMonthKey(`${next.getFullYear()}-${nextMon < 10 ? "0" : ""}${nextMon}`);
  };

  const cells = useMemo(() => {
    const [y, m] = monthKey.split("-").map(Number);
    const firstDayIdx = new Date(y, m - 1, 1).getDay();
    const totalDays = new Date(y, m, 0).getDate();
    const arr: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayIdx; i++) arr.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= totalDays; d++) {
      const ds = `${monthKey}-${d < 10 ? "0" : ""}${d}`;
      arr.push({ dateStr: ds, dayNum: d });
    }
    return arr;
  }, [monthKey]);

  const events = data?.events || [];
  const debtItems = data?.debtDueItems || [];

  const eventsByDate = useMemo(() => {
    const map = new Map<string, { custom: CalendarEvent[]; debts: DebtDueItem[] }>();
    for (const ev of events) {
      const key = ev.eventdate.slice(0, 10);
      const bucket = map.get(key) || { custom: [], debts: [] };
      bucket.custom.push(ev);
      map.set(key, bucket);
    }
    for (const d of debtItems) {
      if (!d.duedate) continue;
      const key = d.duedate.slice(0, 10);
      const bucket = map.get(key) || { custom: [], debts: [] };
      bucket.debts.push(d);
      map.set(key, bucket);
    }
    return map;
  }, [events, debtItems]);

  const selectedBucket = eventsByDate.get(selectedDate) || { custom: [], debts: [] };
  const todayStr = getLocalDateInputValue();

  const openAddForSelected = () => {
    setTitle("");
    setEventDate(selectedDate || todayStr);
    setEventType("bill");
    setAmount("");
    setNote("");
    setAddOpen(true);
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !eventDate) {
      showToast("Judul dan tanggal wajib diisi.", "warning");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          eventdate: eventDate,
          eventtype: eventType,
          amount: amount ? parseNumericInput(amount) : null,
          note: note.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan agenda.");

      showToast("Tanggal penting berhasil ditambahkan ke Kalender!", "success");
      setAddOpen(false);
      setSelectedDate(eventDate);
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleCompleted = async (ev: CalendarEvent) => {
    try {
      const res = await fetch("/api/calendar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ev.id, iscompleted: !ev.iscompleted }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status.");
      showToast(ev.iscompleted ? "Agenda dibuka kembali." : "Agenda ditandai selesai!", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal mengubah status.", "error");
    }
  };

  const handleDelete = async (ev: CalendarEvent) => {
    const ok = await confirmAction({
      title: "Hapus Jadwal Kalender?",
      message: `Agenda "${ev.title}" pada ${formatDateId(ev.eventdate)} akan dihapus.`,
      confirmLabel: "Hapus",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/calendar?id=${encodeURIComponent(ev.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus.");
      showToast("Agenda dihapus.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Kalender Keuangan</h1>
          <p className="text-xs text-slate-500">
            Catat tanggal jatuh tempo tagihan, gajian, dan otomatis tampilkan jatuh tempo hutang.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForSelected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold shadow-xs cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Tanggal Penting</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Kalender Bulanan */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {formatMonthLabel(monthKey)}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 mb-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell, idx) => {
                if (!cell.dateStr) {
                  return <div key={`empty-${idx}`} className="h-12 sm:h-14" />;
                }
                const bucket = eventsByDate.get(cell.dateStr);
                const isSelected = selectedDate === cell.dateStr;
                const isToday = todayStr === cell.dateStr;
                const hasCustom = (bucket?.custom.length || 0) > 0;
                const hasDebt = (bucket?.debts.length || 0) > 0;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    className={`h-12 sm:h-14 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : isToday
                        ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                        : "bg-white text-slate-800 border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/40"
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold tabular-nums">
                      {cell.dayNum}
                    </span>
                    <div className="flex items-center gap-1">
                      {hasCustom && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? "bg-white" : "bg-sky-500"
                          }`}
                        />
                      )}
                      {hasDebt && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? "bg-amber-200" : "bg-rose-500"
                          }`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-4 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-500" /> Agenda / Tagihan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" /> Jatuh Tempo Hutang/Piutang
            </span>
          </div>
        </div>

        {/* Detail Tanggal Terpilih & Daftar Agenda Bulan Ini */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-emerald-700">
                  Tanggal Dipilih
                </p>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {formatDateId(selectedDate)}
                </h3>
              </div>
              <button
                type="button"
                onClick={openAddForSelected}
                className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                + Tambah di tgl ini
              </button>
            </div>

            {selectedBucket.custom.length === 0 && selectedBucket.debts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                Tidak ada jadwal tercatat pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedBucket.custom.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => void toggleCompleted(ev)}
                        className="mt-0.5 text-emerald-600 cursor-pointer shrink-0"
                        aria-label="Ubah status selesai"
                      >
                        {ev.iscompleted ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold ${
                            ev.iscompleted ? "line-through text-slate-400" : "text-slate-900"
                          }`}
                        >
                          {ev.title}
                        </p>
                        {ev.note && <p className="text-[11px] text-slate-500">{ev.note}</p>}
                        {ev.amount !== null && (
                          <p className="text-xs font-extrabold text-slate-800 tabular-nums mt-0.5">
                            {formatRupiah(ev.amount)}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(ev)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Hapus agenda"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {selectedBucket.debts.map((d) => (
                  <div
                    key={`d-${d.id}`}
                    className="rounded-xl border border-rose-200 bg-rose-50/60 p-3"
                  >
                    <p className="text-[10px] font-bold uppercase text-rose-700">
                      Jatuh Tempo {d.type === "debt" ? "Hutang" : "Piutang"} ({d.code})
                    </p>
                    <p className="text-xs font-bold text-slate-900 mt-0.5">{d.personname}</p>
                    <p className="text-xs font-extrabold text-rose-700 tabular-nums mt-0.5">
                      Sisa: {formatRupiah(d.remaining)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daftar Ringkas Semua Agenda Bulan Ini */}
          <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600 mb-2.5">
              Semua Agenda {formatMonthLabel(monthKey)} ({events.length + debtItems.length})
            </h3>
            {events.length === 0 && debtItems.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada agenda di bulan ini.</p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {events.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedDate(ev.eventdate.slice(0, 10))}
                    className="w-full text-left flex items-center justify-between gap-2 rounded-xl hover:bg-slate-50 px-2.5 py-2 text-xs cursor-pointer"
                  >
                    <span className="truncate font-semibold text-slate-800">
                      <span className="text-emerald-700 font-bold mr-1.5">
                        {formatDateId(ev.eventdate)}
                      </span>
                      {ev.title}
                    </span>
                    {ev.amount !== null && (
                      <span className="font-bold tabular-nums text-slate-900 shrink-0">
                        {formatRupiah(ev.amount)}
                      </span>
                    )}
                  </button>
                ))}
                {debtItems.map((d) => (
                  <button
                    key={`list-${d.id}`}
                    type="button"
                    onClick={() => setSelectedDate(d.duedate.slice(0, 10))}
                    className="w-full text-left flex items-center justify-between gap-2 rounded-xl hover:bg-rose-50/50 px-2.5 py-2 text-xs cursor-pointer"
                  >
                    <span className="truncate font-semibold text-rose-800">
                      <span className="font-bold mr-1.5">{formatDateId(d.duedate)}</span>
                      {d.type === "debt" ? "Hutang" : "Piutang"}: {d.personname}
                    </span>
                    <span className="font-bold tabular-nums text-rose-700 shrink-0">
                      {formatRupiah(d.remaining)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Tambah Agenda */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Tambah Tanggal Penting"
        subtitle={`Kode Otomatis: ${nextKldCode}`}
      >
        <form onSubmit={handleAddEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Judul Pengingat / Tagihan *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Bayar Listrik & WiFi / Tanggal Gajian"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal *</label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Jenis</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as CalendarEventType)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                <option value="bill">Tagihan Rutin</option>
                <option value="duedate">Jatuh Tempo</option>
                <option value="payday">Gajian / Pemasukan</option>
                <option value="reminder">Pengingat Lainnya</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Estimasi Nominal (Opsional)
              </label>
              <input
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="350000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catatan</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Keterangan"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Simpan ke Kalender</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
