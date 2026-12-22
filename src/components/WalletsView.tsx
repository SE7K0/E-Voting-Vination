"use client";

import React, { useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  Edit3,
  Loader2,
  Plus,
  Smartphone,
  Tag,
  Trash2,
} from "lucide-react";
import type { Category, Wallet, WalletType } from "@/types/monetra";
import { formatRupiah, parseNumericInput } from "@/lib/format";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface WalletsViewProps {
  wallets: Wallet[];
  categories: Category[];
  onOpenTransfer: () => void;
  onMutated: () => void;
}

const WALLET_COLORS = ["#059669", "#0284C7", "#0D9488", "#D97706", "#E11D48", "#4F46E5"];

export function WalletsView({
  wallets,
  categories,
  onOpenTransfer,
  onMutated,
}: WalletsViewProps) {
  const { showToast, confirmAction } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<WalletType>("ewallet");
  const [balance, setBalance] = useState("");
  const [color, setColor] = useState(WALLET_COLORS[0]);
  const [saving, setSaving] = useState(false);

  // Category quick add
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"expense" | "income">("expense");
  const [addingCat, setAddingCat] = useState(false);

  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setType("ewallet");
    setBalance("0");
    setColor(WALLET_COLORS[0]);
    setModalOpen(true);
  };

  const openEdit = (w: Wallet) => {
    setEditing(w);
    setName(w.name);
    setType(w.type);
    setBalance(String(w.balance));
    setColor(w.color || WALLET_COLORS[0]);
    setModalOpen(true);
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Nama dompet wajib diisi.", "warning");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/wallets", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          name: name.trim(),
          type,
          balance: parseNumericInput(balance),
          color,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan dompet.");

      showToast(editing ? "Dompet diperbarui." : "Dompet baru ditambahkan!", "success");
      setModalOpen(false);
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWallet = async (w: Wallet) => {
    const ok = await confirmAction({
      title: "Hapus Dompet?",
      message: `Dompet "${w.name}" akan dihapus permanen (hanya bisa dihapus jika tidak memiliki riwayat transaksi).`,
      confirmLabel: "Ya, Hapus",
      danger: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/wallets?id=${encodeURIComponent(w.id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus dompet.");
      showToast("Dompet dihapus.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus dompet.", "error");
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setAddingCat(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          type: catType,
          color: catType === "income" ? "#059669" : "#F97316",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambah kategori.");
      setCatName("");
      showToast("Kategori baru ditambahkan!", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambah kategori.", "error");
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = async (c: Category) => {
    const ok = await confirmAction({
      title: "Hapus Kategori?",
      message: `Kategori "${c.name}" akan dihapus. Transaksi lama tetap menyimpan nama kategorinya dengan aman.`,
      confirmLabel: "Hapus",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/categories?id=${encodeURIComponent(c.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus kategori.");
      showToast("Kategori dihapus.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Dompet & Rekening</h1>
          <p className="text-xs text-slate-500">
            Pisahkan Tunai, Rekening Bank, dan E-Wallet agar tidak pernah salah akun.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenTransfer}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Pindah Saldo</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Dompet</span>
          </button>
        </div>
      </div>

      {/* Total Balance Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 p-5 text-white shadow-md">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
          Total Gabungan Seluruh Dompet
        </p>
        <p className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums">
          {formatRupiah(totalBalance)}
        </p>
      </div>

      {/* Wallets Grid 2-3 Kolom */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {wallets.map((w) => {
          const Icon =
            w.type === "cash" ? Banknote : w.type === "bank" ? Building2 : Smartphone;
          const typeLabel =
            w.type === "cash" ? "Tunai" : w.type === "bank" ? "Rekening Bank" : "E-Wallet";
          return (
            <div
              key={w.id}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs hover:shadow-md flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl text-white flex items-center justify-center shadow-xs"
                    style={{ backgroundColor: w.color || "#059669" }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{w.name}</p>
                    <p className="text-[11px] font-medium text-slate-500">{typeLabel}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-slate-100 cursor-pointer"
                    aria-label="Edit dompet"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteWallet(w)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Hapus dompet"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] text-slate-500">Saldo Saat Ini</p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {formatRupiah(w.balance)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Kelola Kategori Kustom */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-emerald-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Kategori Transaksi</h2>
            <p className="text-[11px] text-slate-500">
              Tambahkan kategori sesuai gaya hidup Anda.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama kategori baru (misal: Kopi, Cicilan, Freelance)"
            className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
          />
          <select
            value={catType}
            onChange={(e) => setCatType(e.target.value as "expense" | "income")}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
          <button
            type="submit"
            disabled={addingCat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-bold cursor-pointer"
          >
            {addingCat ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Tambah</span>
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <p className="text-xs font-bold text-rose-700 mb-2">Kategori Pengeluaran</p>
            <div className="flex flex-wrap gap-1.5">
              {categories
                .filter((c) => c.type === "expense")
                .map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 text-slate-800 px-2.5 py-1 text-xs font-semibold"
                  >
                    {c.name}
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(c)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label={`Hapus kategori ${c.name}`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold text-emerald-700 mb-2">Kategori Pemasukan</p>
            <div className="flex flex-wrap gap-1.5">
              {categories
                .filter((c) => c.type === "income")
                .map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 text-emerald-800 px-2.5 py-1 text-xs font-semibold"
                  >
                    {c.name}
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(c)}
                      className="text-emerald-400 hover:text-rose-600 cursor-pointer"
                      aria-label={`Hapus kategori ${c.name}`}
                    >
                      &times;
                    </button>
                  </span>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Tambah/Edit Dompet */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Dompet" : "Tambah Dompet Baru"}
      >
        <form onSubmit={handleSaveWallet} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Dompet / Akun *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: BCA, GoPay, Dana, Dompet Saku"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Jenis</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as WalletType)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                <option value="cash">Tunai</option>
                <option value="bank">Rekening Bank</option>
                <option value="ewallet">E-Wallet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Saldo {editing ? "Saat Ini" : "Awal"} (Rp)
              </label>
              <input
                type="number"
                step="any"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Warna Kartu</label>
            <div className="flex items-center gap-2">
              {WALLET_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  className={`w-8 h-8 rounded-full cursor-pointer ${
                    color === hex ? "ring-2 ring-offset-2 ring-slate-900 scale-105" : ""
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Pilih warna ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
    </div>
  );
}
