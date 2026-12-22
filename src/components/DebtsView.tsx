"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  CircleDollarSign,
  HandCoins,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import type { Debt, DebtPayment, DebtType, Wallet } from "@/types/monetra";
import {
  formatDateId,
  formatDateTimeTable,
  formatRupiah,
  getDaysDiffFromToday,
  getDueBadgeText,
  parseNumericInput,
} from "@/lib/format";
import { monetraCache } from "@/lib/cache";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface DebtsViewProps {
  wallets: Wallet[];
  nextHtgCode: string;
  refreshToken: number;
  onMutated: () => void;
}

interface DebtsPayload {
  items: Debt[];
  payments: DebtPayment[];
}

export function DebtsView({
  wallets,
  nextHtgCode,
  refreshToken,
  onMutated,
}: DebtsViewProps) {
  const { showToast, confirmAction } = useToast();

  const [tab, setTab] = useState<DebtType>("debt");
  const [data, setData] = useState<DebtsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Add Debt modal
  const [addOpen, setAddOpen] = useState(false);
  const [debtType, setDebtType] = useState<DebtType>("debt");
  const [personName, setPersonName] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Pay modal
  const [payTarget, setPayTarget] = useState<Debt | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payWalletId, setPayWalletId] = useState("");
  const [syncWallet, setSyncWallet] = useState(true);
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);

  const fetchDebts = useCallback(async () => {
    const cached = monetraCache.get<DebtsPayload>("debts");
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/debts");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat data hutang.");
      monetraCache.set("debts", json);
      setData(json);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat data.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchDebts();
  }, [fetchDebts, refreshToken]);

  const items = data?.items || [];
  const payments = data?.payments || [];
  const filtered = items.filter((d) => d.type === tab);

  const totalDebtRem = items
    .filter((d) => d.type === "debt" && d.status !== "paid")
    .reduce((s, d) => s + Math.max(0, d.totalamount - d.paidamount), 0);

  const totalRecvRem = items
    .filter((d) => d.type === "receivable" && d.status !== "paid")
    .reduce((s, d) => s + Math.max(0, d.totalamount - d.paidamount), 0);

  const openAdd = () => {
    setDebtType(tab);
    setPersonName("");
    setTotalAmount("");
    setDueDate("");
    setNote("");
    setAddOpen(true);
  };

  const handleAddDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseNumericInput(totalAmount);
    if (!personName.trim() || amt <= 0) {
      showToast("Nama pihak dan nominal wajib diisi.", "warning");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: debtType,
          personname: personName.trim(),
          totalamount: amt,
          duedate: dueDate || null,
          note: note.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mencatat.");

      showToast(
        `${debtType === "debt" ? "Hutang" : "Piutang"} berhasil dicatat!`,
        "success"
      );
      setAddOpen(false);
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal mencatat.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openPayModal = (d: Debt) => {
    const rem = Math.max(0, d.totalamount - d.paidamount);
    setPayTarget(d);
    setPayAmount(String(rem));
    setPayWalletId(wallets[0]?.id || "");
    setSyncWallet(true);
    setPayNote("");
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = parseNumericInput(payAmount);
    if (amt <= 0) {
      showToast("Nominal cicilan harus lebih dari 0.", "warning");
      return;
    }

    setPaying(true);
    try {
      const res = await fetch(`/api/debts/${payTarget.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          walletid: syncWallet ? payWalletId : null,
          syncWallet,
          note: payNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan pembayaran.");

      showToast("Pembayaran cicilan berhasil dicatat!", "success");
      setPayTarget(null);
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membayar.", "error");
    } finally {
      setPaying(false);
    }
  };

  const handleDelete = async (d: Debt) => {
    const ok = await confirmAction({
      title: `Hapus ${d.type === "debt" ? "Hutang" : "Piutang"}?`,
      message: `Catatan ${d.code} atas nama ${d.personname} beserta riwayat cicilannya akan dihapus.`,
      confirmLabel: "Ya, Hapus",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/debts?id=${encodeURIComponent(d.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus.");
      showToast("Catatan berhasil dihapus.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Hutang & Piutang</h1>
          <p className="text-xs text-slate-500">
            Catat cicilan bertahap & pantau jatuh tempo otomatis di Kalender dan Beranda.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold shadow-xs cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Catat {tab === "debt" ? "Hutang" : "Piutang"}</span>
        </button>
      </div>

      {/* Ringkasan 2 Kolom */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white border border-rose-100 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-500">Sisa Hutang Saya</p>
          <p className="mt-1.5 text-lg sm:text-2xl font-extrabold text-rose-600 tabular-nums">
            {formatRupiah(totalDebtRem)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Kewajiban yang harus dibayar</p>
        </div>
        <div className="rounded-2xl bg-white border border-emerald-100 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-slate-500">Sisa Piutang (Dipinjam)</p>
          <p className="mt-1.5 text-lg sm:text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(totalRecvRem)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Uang Anda di orang lain</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => setTab("debt")}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "debt" ? "bg-white text-rose-700 shadow-xs" : "text-slate-600"
          }`}
        >
          Hutang Saya ({items.filter((i) => i.type === "debt").length})
        </button>
        <button
          type="button"
          onClick={() => setTab("receivable")}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "receivable" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600"
          }`}
        >
          Piutang ({items.filter((i) => i.type === "receivable").length})
        </button>
      </div>

      {loading && !data ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 py-12 text-center">
          <HandCoins className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-2 text-sm font-bold text-slate-700">
            Belum ada catatan {tab === "debt" ? "hutang" : "piutang"}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-3 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            + Tambah catatan pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((d) => {
            const rem = Math.max(0, d.totalamount - d.paidamount);
            const pct = Math.min(100, Math.round((d.paidamount / Math.max(1, d.totalamount)) * 100));
            const isPaid = d.status === "paid";
            const diff = d.duedate ? getDaysDiffFromToday(d.duedate) : null;
            const itemPayments = payments.filter((p) => p.debtid === d.id);

            return (
              <div
                key={d.id}
                className={`rounded-2xl bg-white border p-4 shadow-xs space-y-3 ${
                  isPaid ? "border-emerald-200 bg-emerald-50/20" : "border-slate-200/80"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono font-bold text-slate-400">
                        {d.code}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          isPaid
                            ? "bg-emerald-100 text-emerald-800"
                            : d.status === "partial"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {isPaid ? "Lunas" : d.status === "partial" ? "Cicilan Berjalan" : "Belum Lunas"}
                      </span>
                      {!isPaid && diff !== null && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            diff < 0
                              ? "bg-rose-600 text-white"
                              : diff <= 3
                              ? "bg-amber-500 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {getDueBadgeText(diff)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 mt-1">
                      {d.personname}
                    </h3>
                    {d.note && <p className="text-xs text-slate-500 mt-0.5">{d.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(d)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Hapus catatan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">
                      Terbayar{" "}
                      <strong className="text-slate-800 tabular-nums">
                        {formatRupiah(d.paidamount)}
                      </strong>{" "}
                      / {formatRupiah(d.totalamount)}
                    </span>
                    <span className="font-extrabold text-slate-900 tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isPaid
                          ? "bg-emerald-500"
                          : d.type === "debt"
                          ? "bg-rose-500"
                          : "bg-teal-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                  <div className="text-xs text-slate-600">
                    {d.duedate && (
                      <span className="inline-flex items-center gap-1 mr-3">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {formatDateId(d.duedate)}
                      </span>
                    )}
                    {!isPaid && (
                      <span className="font-bold text-slate-900 tabular-nums">
                        Sisa: {formatRupiah(rem)}
                      </span>
                    )}
                  </div>

                  {!isPaid ? (
                    <button
                      type="button"
                      onClick={() => openPayModal(d)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <CircleDollarSign className="w-3.5 h-3.5" />
                      <span>{d.type === "debt" ? "Bayar Cicilan" : "Catat Diterima"}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Selesai
                    </span>
                  )}
                </div>

                {itemPayments.length > 0 && (
                  <div className="rounded-xl bg-slate-50 p-2.5 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Riwayat Cicilan ({itemPayments.length})
                    </p>
                    {itemPayments.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className="flex justify-between text-[11px] text-slate-600 gap-2"
                      >
                        <span className="truncate">
                          {formatDateTimeTable(p.paymentdate)} &middot; {p.note}
                        </span>
                        <span className="font-bold text-slate-800 tabular-nums shrink-0">
                          {formatRupiah(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah Hutang/Piutang */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Catat Hutang / Piutang Baru"
        subtitle={`Kode Otomatis: ${nextHtgCode}`}
      >
        <form onSubmit={handleAddDebt} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setDebtType("debt")}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                debtType === "debt" ? "bg-rose-600 text-white" : "text-slate-600"
              }`}
            >
              Hutang Saya
            </button>
            <button
              type="button"
              onClick={() => setDebtType("receivable")}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                debtType === "receivable" ? "bg-emerald-600 text-white" : "text-slate-600"
              }`}
            >
              Piutang (Orang Pinjam)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Orang / Lembaga *
              </label>
              <input
                type="text"
                required
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Contoh: Raka / Paylater"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Total Nominal (Rp) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="500000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal Jatuh Tempo
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catatan</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Keterangan singkat"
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
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Bayar Cicilan */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={
          payTarget?.type === "debt"
            ? `Bayar Hutang ke ${payTarget?.personname}`
            : `Terima Pembayaran dari ${payTarget?.personname}`
        }
        subtitle={
          payTarget
            ? `Sisa tagihan: ${formatRupiah(
                Math.max(0, payTarget.totalamount - payTarget.paidamount)
              )}`
            : undefined
        }
      >
        <form onSubmit={handlePaySubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nominal Pembayaran / Cicilan (Rp) *
            </label>
            <input
              type="number"
              required
              min="1"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-extrabold tabular-nums"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={syncWallet}
              onChange={(e) => setSyncWallet(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <span className="text-xs font-semibold text-slate-800">
              {payTarget?.type === "debt"
                ? "Otomatis potong saldo dompet & catat ke riwayat transaksi"
                : "Otomatis tambah saldo dompet & catat ke riwayat transaksi"}
            </span>
          </label>

          {syncWallet && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pilih Dompet Terkait
              </label>
              <select
                value={payWalletId}
                onChange={(e) => setPayWalletId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatRupiah(w.balance)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Catatan Cicilan</label>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Contoh: Cicilan ke-1 / Pelunasan"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={paying}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              {paying && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Konfirmasi Pembayaran</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
