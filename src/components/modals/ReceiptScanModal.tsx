"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Check, ImageUp, Loader2, ReceiptText, RotateCcw } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import type { Category, ReceiptParseResult, Wallet } from "@/types/monetra";
import { formatRupiah, getLocalDateTimeInputValue, parseNumericInput } from "@/lib/format";

interface ReceiptScanModalProps {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  onSaved: () => void;
}

async function compressImageFile(file: File): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak dapat dibaca."));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser tidak mendukung kompresi gambar."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        const commaIdx = dataUrl.indexOf(",");
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: "image/jpeg",
          previewUrl: dataUrl,
        });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export function ReceiptScanModal({
  open,
  onClose,
  wallets,
  categories,
  onSaved,
}: ReceiptScanModalProps) {
  const { showToast } = useToast();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsed, setParsed] = useState<ReceiptParseResult | null>(null);

  // Editable confirmation fields
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dateTime, setDateTime] = useState(getLocalDateTimeInputValue());
  const [note, setNote] = useState("");

  const expenseCategories = categories.filter((c) => c.type === "expense");

  useEffect(() => {
    if (!open) {
      setPreviewUrl("");
      setParsed(null);
      setScanning(false);
      setAmount("");
      setNote("");
    } else {
      setWalletId(wallets[0]?.id || "");
      setCategoryId(expenseCategories[0]?.id || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Mohon pilih file gambar (JPG, PNG, atau WebP).", "warning");
      return;
    }

    setScanning(true);
    setParsed(null);
    try {
      const compressed = await compressImageFile(file);
      setPreviewUrl(compressed.previewUrl);

      const res = await fetch("/api/ai/receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
          clientNow: getLocalDateTimeInputValue(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memindai struk.");

      const result = json as ReceiptParseResult;
      setParsed(result);
      setAmount(String(result.totalAmount || ""));
      setNote(result.note || result.merchant || "");
      setDateTime(result.date ? result.date.slice(0, 16) : getLocalDateTimeInputValue());

      const matchedCat = expenseCategories.find(
        (c) =>
          c.name.toLowerCase() === (result.suggestedCategory || "").toLowerCase() ||
          c.name.toLowerCase().includes((result.suggestedCategory || "").toLowerCase())
      );
      setCategoryId(matchedCat?.id || expenseCategories[0]?.id || "");
      showToast("Struk berhasil dibaca AI! Cek ringkasan lalu klik Simpan.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membaca struk.", "error");
    } finally {
      setScanning(false);
    }
  };

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseNumericInput(amount);
    if (numericAmount <= 0) {
      showToast("Nominal pengeluaran harus lebih dari 0.", "warning");
      return;
    }
    if (!walletId) {
      showToast("Pilih dompet pembayaran terlebih dahulu.", "warning");
      return;
    }

    const selectedCat = expenseCategories.find((c) => c.id === categoryId);

    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "expense",
          amount: numericAmount,
          walletid: walletId,
          categoryid: categoryId || null,
          categoryname: selectedCat?.name || parsed?.suggestedCategory || "Belanja",
          note: note.trim() || parsed?.merchant || "Pengeluaran struk",
          source: "receipt",
          transactiondate: new Date(dateTime).toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan pengeluaran.");

      showToast("Pengeluaran dari struk berhasil dicatat!", "success");
      onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan struk.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Scan Foto / Gambar Struk"
      subtitle="Deteksi otomatis toko, nominal, dan kategori lewat AI Vision"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFilePicked}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFilePicked}
          className="hidden"
        />

        {!previewUrl ? (
          <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ReceiptText className="w-7 h-7" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-900">
              Foto struk belanja atau pilih gambar dari galeri
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Otomatis dikompres ringan (JPG/PNG/WebP, maks 5 MB) agar cepat dibaca AI.
            </p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold py-3 px-4 shadow-sm cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Ambil Foto Struk</span>
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold py-3 px-4 cursor-pointer"
              >
                <ImageUp className="w-4 h-4 text-emerald-600" />
                <span>Unggah Gambar</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Pratinjau struk"
                className="w-20 h-24 object-cover rounded-xl border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                {scanning ? (
                  <div className="flex items-center gap-2 text-emerald-700 py-4">
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                    <div>
                      <p className="text-sm font-bold">Sedang membaca struk...</p>
                      <p className="text-xs text-slate-500">
                        Mendeteksi nama toko, daftar item, dan total akhir.
                      </p>
                    </div>
                  </div>
                ) : parsed ? (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {parsed.merchant}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewUrl("");
                          setParsed(null);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Ganti Foto
                      </button>
                    </div>
                    <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      {parsed.confidenceNote}
                    </p>
                    {parsed.items.length > 0 && (
                      <div className="mt-2 max-h-20 overflow-y-auto space-y-0.5 text-[11px] text-slate-600">
                        {parsed.items.slice(0, 6).map((it, idx) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="truncate">{it.name}</span>
                            <span className="tabular-nums font-semibold shrink-0">
                              {formatRupiah(it.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-2">
                    <p className="text-xs text-rose-600 font-semibold">
                      Struk gagal dibaca otomatis. Anda bisa mencoba foto ulang yang lebih jelas.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPreviewUrl("")}
                      className="mt-2 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Foto / Unggah Ulang
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!scanning && parsed && (
              <form onSubmit={handleSaveReceipt} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Total Pengeluaran (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-extrabold text-rose-600 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Bayar Pakai Dompet *
                    </label>
                    <select
                      value={walletId}
                      onChange={(e) => setWalletId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Kategori
                    </label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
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
                      Tanggal & Jam Struk
                    </label>
                    <input
                      type="datetime-local"
                      value={dateTime}
                      onChange={(e) => setDateTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catatan (Ringkas 1 Baris)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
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
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>Konfirmasi & Simpan</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
