"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Loader2,
  PiggyBank,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { SavingsGoal, SavingsKind, SavingsTransaction, Wallet } from "@/types/monetra";
import {
  formatDateId,
  formatDateTimeTable,
  formatRupiah,
  parseNumericInput,
} from "@/lib/format";
import { monetraCache } from "@/lib/cache";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface SavingsViewProps {
  wallets: Wallet[];
  nextSmpCode: string;
  refreshToken: number;
  onMutated: () => void;
}

interface SavingsPayload {
  items: SavingsGoal[];
  transactions: SavingsTransaction[];
}

export function SavingsView({
  wallets,
  nextSmpCode,
  refreshToken,
  onMutated,
}: SavingsViewProps) {
  const { showToast, confirmAction } = useToast();

  const [data, setData] = useState<SavingsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SavingsKind>("emergency");
  const [targetAmount, setTargetAmount] = useState("");
  const [initialAmount, setInitialAmount] = useState("0");
  const [targetDate, setTargetDate] = useState("");
  const [saving, setSaving] = useState(false);

  // Deposit / Withdraw modal
  const [txGoal, setTxGoal] = useState<SavingsGoal | null>(null);
  const [txType, setTxType] = useState<"deposit" | "withdraw">("deposit");
  const [txAmount, setTxAmount] = useState("");
  const [txWalletId, setTxWalletId] = useState("");
  const [syncWallet, setSyncWallet] = useState(true);
  const [txNote, setTxNote] = useState("");
  const [processing, setProcessing] = useState(false);

  const fetchSavings = useCallback(async () => {
    const cached = monetraCache.get<SavingsPayload>("savings");
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/savings");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat data simpanan.");
      monetraCache.set("savings", json);
      setData(json);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat simpanan.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchSavings();
  }, [fetchSavings, refreshToken]);

  const items = data?.items || [];
  const txs = data?.transactions || [];

  const totalEmergency = items
    .filter((i) => i.kind === "emergency")
    .reduce((s, i) => s + i.currentamount, 0);
  const totalRegular = items
    .filter((i) => i.kind === "savings")
    .reduce((s, i) => s + i.currentamount, 0);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseNumericInput(targetAmount);
    if (!name.trim() || target <= 0) {
      showToast("Nama dan target nominal wajib diisi.", "warning");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          targetamount: target,
          currentamount: Math.max(0, parseNumericInput(initialAmount)),
          targetdate: targetDate || null,
          color: kind === "emergency" ? "#059669" : "#0284C7",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal membuat simpanan.");

      showToast("Target simpanan berhasil dibuat!", "success");
      setAddOpen(false);
      setName("");
      setTargetAmount("");
      setInitialAmount("0");
      setTargetDate("");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openTransact = (goal: SavingsGoal, mode: "deposit" | "withdraw") => {
    setTxGoal(goal);
    setTxType(mode);
    setTxAmount("");
    setTxWalletId(wallets[0]?.id || "");
    setSyncWallet(true);
    setTxNote("");
  };

  const handleTransact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txGoal) return;
    const amt = parseNumericInput(txAmount);
    if (amt <= 0) {
      showToast("Nominal harus lebih dari 0.", "warning");
      return;
    }

    setProcessing(true);
    try {
      const res = await fetch(`/api/savings/${txGoal.id}/transact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: txType,
          amount: amt,
          walletid: syncWallet ? txWalletId : null,
          syncWallet,
          note: txNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memproses mutasi.");

      showToast(
        txType === "deposit" ? "Berhasil setor ke simpanan!" : "Penarikan simpanan dicatat.",
        "success"
      );
      setTxGoal(null);
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memproses.", "error");
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async (g: SavingsGoal) => {
    const ok = await confirmAction({
      title: "Hapus Kantong Simpanan?",
      message: `Target "${g.name}" (${g.code}) dan riwayat setor/tariknya akan dihapus.`,
      confirmLabel: "Ya, Hapus",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/savings?id=${encodeURIComponent(g.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus.");
      showToast("Simpanan dihapus.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Simpanan & Dana Darurat</h1>
          <p className="text-xs text-slate-500">
            Pisahkan dana darurat dan target tabungan agar tidak terpakai untuk jajan harian.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold shadow-xs cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Target Baru</span>
        </button>
      </div>

      {/* Ringkasan 2 Kolom */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-emerald-100 text-[11px] font-bold uppercase">
            <ShieldCheck className="w-4 h-4" />
            <span>Dana Darurat</span>
          </div>
          <p className="mt-1.5 text-lg sm:text-2xl font-extrabold tabular-nums">
            {formatRupiah(totalEmergency)}
          </p>
          <p className="text-[11px] text-emerald-100 mt-0.5">Jaring pengaman finansial Anda</p>
        </div>
        <div className="rounded-2xl bg-white border border-sky-200 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-sky-700 text-[11px] font-bold uppercase">
            <PiggyBank className="w-4 h-4" />
            <span>Simpanan & Impian</span>
          </div>
          <p className="mt-1.5 text-lg sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatRupiah(totalRegular)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Tabungan jangka pendek & panjang</p>
        </div>
      </div>

      {loading && !data ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 py-12 text-center">
          <PiggyBank className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-2 text-sm font-bold text-slate-700">
            Belum ada kantong Dana Darurat atau Simpanan
          </p>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="mt-3 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            + Mulai sisihkan Dana Darurat pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {items.map((g) => {
            const pct = Math.min(
              100,
              Math.round((g.currentamount / Math.max(1, g.targetamount)) * 100)
            );
            const isEmergency = g.kind === "emergency";
            const recent = txs.filter((t) => t.goalid === g.id).slice(0, 3);

            return (
              <div
                key={g.id}
                className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          isEmergency
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {isEmergency ? "Dana Darurat" : "Simpanan"}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{g.code}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 mt-1">{g.name}</h3>
                    {g.targetdate && (
                      <p className="text-[11px] text-slate-500">
                        Target tanggal: {formatDateId(g.targetdate)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(g)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Hapus simpanan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(g.currentamount)}{" "}
                      <span className="font-normal text-slate-500">
                        / {formatRupiah(g.targetamount)}
                      </span>
                    </span>
                    <span className="font-extrabold text-emerald-700 tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isEmergency ? "bg-emerald-500" : "bg-sky-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openTransact(g, "deposit")}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-bold cursor-pointer"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    <span>Setor Dana</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTransact(g, "withdraw")}
                    disabled={g.currentamount <= 0}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 py-2 text-xs font-bold cursor-pointer"
                  >
                    <ArrowUpFromLine className="w-3.5 h-3.5" />
                    <span>Tarik</span>
                  </button>
                </div>

                {recent.length > 0 && (
                  <div className="rounded-xl bg-slate-50 p-2.5 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Mutasi Terakhir</p>
                    {recent.map((t) => (
                      <div key={t.id} className="flex justify-between text-[11px] gap-2">
                        <span className="text-slate-600 truncate">
                          {formatDateTimeTable(t.createdat)} &middot; {t.note}
                        </span>
                        <span
                          className={`font-bold tabular-nums shrink-0 ${
                            t.type === "deposit" ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          {t.type === "deposit" ? "+" : "-"}
                          {formatRupiah(t.amount)}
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

      {/* Modal Buat Target Baru */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Buat Kantong Simpanan / Dana Darurat"
        subtitle={`Kode Otomatis: ${nextSmpCode}`}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setKind("emergency")}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                kind === "emergency" ? "bg-emerald-600 text-white" : "text-slate-600"
              }`}
            >
              Dana Darurat
            </button>
            <button
              type="button"
              onClick={() => setKind("savings")}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                kind === "savings" ? "bg-sky-600 text-white" : "text-slate-600"
              }`}
            >
              Simpanan / Target
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Kantong *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Dana Darurat 6 Bulan / Laptop Baru"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Target Nominal (Rp) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="10000000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Saldo Terkumpul Awal
              </label>
              <input
                type="number"
                min="0"
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Target Tanggal (Opsional)
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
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

      {/* Modal Setor / Tarik */}
      <Modal
        open={Boolean(txGoal)}
        onClose={() => setTxGoal(null)}
        title={
          txType === "deposit"
            ? `Setor ke ${txGoal?.name}`
            : `Tarik dari ${txGoal?.name}`
        }
        subtitle={
          txGoal ? `Saldo simpanan saat ini: ${formatRupiah(txGoal.currentamount)}` : undefined
        }
      >
        <form onSubmit={handleTransact} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nominal (Rp) *
            </label>
            <input
              type="number"
              required
              min="1"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="250000"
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
              {txType === "deposit"
                ? "Potong saldo dari dompet pilihan"
                : "Masukkan hasil tarikan ke dompet pilihan"}
            </span>
          </label>

          {syncWallet && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Dompet</label>
              <select
                value={txWalletId}
                onChange={(e) => setTxWalletId(e.target.value)}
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
            <label className="block text-xs font-bold text-slate-700 mb-1">Catatan</label>
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Contoh: Sisihkan gajian"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTxGoal(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={processing}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{txType === "deposit" ? "Setor Sekarang" : "Tarik Dana"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
