"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import type { Category, Transaction, TransactionType, Wallet } from "@/types/monetra";
import { getLocalDateTimeInputValue, parseNumericInput } from "@/lib/format";

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  nextTrxCode: string;
  nextTrfCode: string;
  editingTx?: Transaction | null;
  defaultType?: TransactionType;
  onSaved: () => void;
}

export function TransactionModal({
  open,
  onClose,
  wallets,
  categories,
  nextTrxCode,
  nextTrfCode,
  editingTx,
  defaultType = "expense",
  onSaved,
}: TransactionModalProps) {
  const { showToast } = useToast();

  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState("");
  const [targetWalletId, setTargetWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [dateTime, setDateTime] = useState(getLocalDateTimeInputValue());
  const [saving, setSaving] = useState(false);

  const filteredCategories = categories.filter(
    (c) => c.type === (type === "income" ? "income" : "expense")
  );

  useEffect(() => {
    if (!open) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setWalletId(editingTx.walletid);
      setTargetWalletId(editingTx.targetwalletid || "");
      setCategoryId(editingTx.categoryid || "");
      setNote(editingTx.note || "");
      setDateTime(getLocalDateTimeInputValue(new Date(editingTx.transactiondate)));
    } else {
      setType(defaultType);
      setAmount("");
      setWalletId(wallets[0]?.id || "");
      setTargetWalletId(wallets[1]?.id || "");
      const initialCats = categories.filter(
        (c) => c.type === (defaultType === "income" ? "income" : "expense")
      );
      setCategoryId(initialCats[0]?.id || "");
      setNote("");
      setDateTime(getLocalDateTimeInputValue());
    }
  }, [open, editingTx, defaultType, wallets, categories]);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType !== "transfer") {
      const nextCats = categories.filter(
        (c) => c.type === (nextType === "income" ? "income" : "expense")
      );
      setCategoryId(nextCats[0]?.id || "");
    } else if (!targetWalletId && wallets.length > 1) {
      const alt = wallets.find((w) => w.id !== walletId);
      setTargetWalletId(alt?.id || "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseNumericInput(amount);
    if (numericAmount <= 0) {
      showToast("Nominal transaksi harus lebih dari 0.", "warning");
      return;
    }
    if (!walletId) {
      showToast("Pilih dompet sumber terlebih dahulu.", "warning");
      return;
    }
    if (type === "transfer") {
      if (!targetWalletId) {
        showToast("Pilih dompet tujuan transfer.", "warning");
        return;
      }
      if (targetWalletId === walletId) {
        showToast("Dompet asal dan tujuan transfer tidak boleh sama.", "warning");
        return;
      }
    }

    const selectedCat = filteredCategories.find((c) => c.id === categoryId);
    const payload = {
      type,
      amount: numericAmount,
      walletid: walletId,
      targetwalletid: type === "transfer" ? targetWalletId : null,
      categoryid: type === "transfer" ? null : categoryId || null,
      categoryname: type === "transfer" ? "Transfer Dompet" : selectedCat?.name || "Lainnya",
      note: note.trim(),
      source: editingTx ? editingTx.source : "manual",
      transactiondate: new Date(dateTime).toISOString(),
    };

    setSaving(true);
    try {
      const url = editingTx ? `/api/transactions/${editingTx.id}` : "/api/transactions";
      const method = editingTx ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan transaksi.");

      showToast(
        editingTx ? "Transaksi berhasil diperbarui." : "Transaksi berhasil dicatat!",
        "success"
      );
      onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const displayCode = editingTx
    ? editingTx.code
    : type === "transfer"
    ? nextTrfCode
    : nextTrxCode;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTx ? "Edit Transaksi" : "Catat Transaksi Baru"}
      subtitle={`Kode Otomatis: ${displayCode}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Selector Tipe */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-slate-100">
          <button
            type="button"
            onClick={() => handleTypeSwitch("expense")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              type === "expense"
                ? "bg-rose-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            Keluar
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch("income")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              type === "income"
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Masuk
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch("transfer")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              type === "transfer"
                ? "bg-sky-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Transfer
          </button>
        </div>

        {/* Kode Otomatis (Read-only preview) & Nominal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kode Transaksi (Otomatis)
            </label>
            <input
              type="text"
              readOnly
              value={displayCode}
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-mono font-bold text-slate-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nominal (Rp) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 25000"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 tabular-nums focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Dompet & Kategori / Tujuan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {type === "transfer" ? "Dari Dompet *" : "Dompet / Akun *"}
            </label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {type === "transfer" ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ke Dompet Tujuan *
              </label>
              <select
                value={targetWalletId}
                onChange={(e) => setTargetWalletId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500"
              >
                <option value="">-- Pilih Dompet Tujuan --</option>
                {wallets
                  .filter((w) => w.id !== walletId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kategori *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Tanggal & Catatan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tanggal & Jam
            </label>
            <input
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Catatan Singkat
            </label>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Makan siang mie ayam"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingTx ? "Simpan Perubahan" : "Simpan Transaksi"}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
