"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Gauge, Loader2, Plus, Trash2 } from "lucide-react";
import type { Budget, Category } from "@/types/monetra";
import {
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  parseNumericInput,
} from "@/lib/format";
import { monetraCache } from "@/lib/cache";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface BudgetsViewProps {
  categories: Category[];
  refreshToken: number;
  onMutated: () => void;
}

export function BudgetsView({
  categories,
  refreshToken,
  onMutated,
}: BudgetsViewProps) {
  const { showToast, confirmAction } = useToast();
  const expenseCategories = categories.filter((c) => c.type === "expense");

  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [items, setItems] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchBudgets = useCallback(async () => {
    const cacheKey = `budgets:${monthKey}`;
    const cached = monetraCache.get<Budget[]>(cacheKey);
    if (cached) {
      setItems(cached);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/budgets?month=${encodeURIComponent(monthKey)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat anggaran.");
      const list: Budget[] = json.items || [];
      monetraCache.set(cacheKey, list);
      setItems(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat anggaran.", "error");
    } finally {
      setLoading(false);
    }
  }, [monthKey, showToast]);

  useEffect(() => {
    void fetchBudgets();
  }, [fetchBudgets, refreshToken]);

  const openModal = () => {
    setCategoryId(expenseCategories[0]?.id || "");
    setLimitAmount("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseNumericInput(limitAmount);
    if (!categoryId || limit <= 0) {
      showToast("Pilih kategori dan masukkan batas nominal lebih dari 0.", "warning");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryid: categoryId,
          monthkey: monthKey,
          limitamount: limit,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan anggaran.");
      showToast("Batas anggaran bulanan disimpan!", "success");
      setModalOpen(false);
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: Budget) => {
    const ok = await confirmAction({
      title: "Hapus Batas Anggaran?",
      message: `Batas pengeluaran untuk kategori "${b.categoryName}" pada ${formatMonthLabel(
        monthKey
      )} akan dihapus.`,
      confirmLabel: "Hapus",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/budgets?id=${encodeURIComponent(b.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus.");
      showToast("Anggaran dihapus.", "success");
      onMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

  const totalLimit = items.reduce((s, b) => s + b.limitamount, 0);
  const totalSpent = items.reduce((s, b) => s + (b.spent || 0), 0);
  const totalPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Batas Pengeluaran (Budget)</h1>
          <p className="text-xs text-slate-500">
            Atur batas bulanan per kategori — peringatan otomatis menyala di 75% dan 100%.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
          />
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Atur Batas</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Total Budget */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">
              Total Anggaran {formatMonthLabel(monthKey)}
            </p>
            <p className="text-lg sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {formatRupiah(totalSpent)}{" "}
              <span className="text-sm font-semibold text-slate-400">
                / {formatRupiah(totalLimit)}
              </span>
            </p>
          </div>
          <span
            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold tabular-nums ${
              totalPct >= 100
                ? "bg-rose-100 text-rose-700"
                : totalPct >= 75
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            Terpakai {totalPct}%
          </span>
        </div>
        <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full ${
              totalPct >= 100
                ? "bg-rose-500"
                : totalPct >= 75
                ? "bg-amber-500"
                : "bg-emerald-500"
            }`}
            style={{ width: `${Math.min(100, totalPct)}%` }}
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 py-12 text-center">
          <Gauge className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-2 text-sm font-bold text-slate-700">
            Belum ada batas anggaran untuk {formatMonthLabel(monthKey)}
          </p>
          <button
            type="button"
            onClick={openModal}
            className="mt-3 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            + Tambah batas pengeluaran kategori
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {items.map((b) => {
            const spent = b.spent || 0;
            const pct = Math.round((spent / Math.max(1, b.limitamount)) * 100);
            const remaining = b.limitamount - spent;
            const isOver = pct >= 100;
            const isWarn = pct >= 75 && pct < 100;

            return (
              <div
                key={b.id}
                className={`rounded-2xl bg-white border p-4 shadow-xs space-y-2.5 ${
                  isOver
                    ? "border-rose-300"
                    : isWarn
                    ? "border-amber-300"
                    : "border-slate-200/80"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {b.categoryName}
                      </h3>
                      {isOver ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Melebihi Batas
                        </span>
                      ) : isWarn ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Hampir Penuh
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Aman
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      Terpakai <strong className="text-slate-900">{formatRupiah(spent)}</strong>{" "}
                      dari {formatRupiah(b.limitamount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(b)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Hapus anggaran"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isOver ? "bg-rose-500" : isWarn ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>

                <div className="flex justify-between text-[11px] font-semibold">
                  <span className={remaining < 0 ? "text-rose-600" : "text-slate-500"}>
                    {remaining < 0
                      ? `Kelebihan ${formatRupiah(Math.abs(remaining))}`
                      : `Sisa anggaran ${formatRupiah(remaining)}`}
                  </span>
                  <span className="font-extrabold text-slate-800 tabular-nums">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Atur Batas Anggaran (${formatMonthLabel(monthKey)})`}
        subtitle="Jika kategori sudah memiliki batas di bulan ini, nilainya akan diperbarui."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kategori Pengeluaran *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Batas Maksimal per Bulan (Rp) *
            </label>
            <input
              type="number"
              required
              min="1"
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
              placeholder="Contoh: 1500000"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-extrabold tabular-nums"
            />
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
              <span>Simpan Batas</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
