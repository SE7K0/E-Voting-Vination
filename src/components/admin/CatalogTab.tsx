"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Info,
  Loader2,
  Play,
  Plus,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import type { AdminCandidate, CategoryItem, MediaType } from "@/lib/types";
import { formatNumber, normalizeImageUrl, parseVideoSource } from "@/lib/format";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { useToast } from "@/components/ui/ToastProvider";

interface CatalogTabProps {
  categories: CategoryItem[];
  candidates: AdminCandidate[];
  onRefreshAfterMutation: () => Promise<void>;
  onPreviewImage: (url: string, title: string) => void;
  onPreviewVideo: (url: string, title: string, subtitle?: string) => void;
}

export function CatalogTab({
  categories,
  candidates,
  onRefreshAfterMutation,
  onPreviewImage,
  onPreviewVideo,
}: CatalogTabProps) {
  const { showToast, confirm } = useToast();

  // Category Modal State
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catId, setCatId] = useState("");
  const [catNama, setCatNama] = useState("");
  const [catTipe, setCatTipe] = useState<MediaType>("photo");
  const [catDesk, setCatDesk] = useState("");
  const [catUrutan, setCatUrutan] = useState(1);
  const [catAktif, setCatAktif] = useState(true);
  const [savingCat, setSavingCat] = useState(false);

  // Candidate Modal State
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [candModalOpen, setCandModalOpen] = useState(false);
  const [candId, setCandId] = useState("");
  const [candKategoriId, setCandKategoriId] = useState("");
  const [candNomor, setCandNomor] = useState("01");
  const [candNama, setCandNama] = useState("");
  const [candAsal, setCandAsal] = useState("");
  const [candJudul, setCandJudul] = useState("");
  const [candDesk, setCandDesk] = useState("");
  const [candFotoUrl, setCandFotoUrl] = useState("");
  const [candFotoBase64, setCandFotoBase64] = useState("");
  const [candVideoUrl, setCandVideoUrl] = useState("");
  const [candAktif, setCandAktif] = useState(true);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [savingCand, setSavingCand] = useState(false);

  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [filterCatId, setFilterCatId] = useState<string>("ALL");

  const openNewCategory = () => {
    setCatId("");
    setCatNama("");
    setCatTipe("photo");
    setCatDesk("");
    setCatUrutan(categories.length + 1);
    setCatAktif(true);
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: CategoryItem) => {
    setCatId(cat.id);
    setCatNama(cat.nama);
    setCatTipe(cat.tipeMedia);
    setCatDesk(cat.deskripsi);
    setCatUrutan(cat.urutan);
    setCatAktif(cat.aktif);
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingCat) return;
    setSavingCat(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: catId,
          nama: catNama.trim(),
          tipeMedia: catTipe,
          deskripsi: catDesk.trim(),
          urutan: catUrutan,
          aktif: catAktif,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal menyimpan kategori.");
      showToast(catId ? "Kategori berhasil diperbarui." : "Kategori baru berhasil ditambahkan.", "success");
      setCatModalOpen(false);
      await onRefreshAfterMutation();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan kategori.", "error");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryItem) => {
    const ok = await confirm({
      title: `Hapus Kategori "${cat.nama}"?`,
      message:
        "Kategori hanya dapat dihapus jika sudah tidak dipakai oleh kandidat mana pun. Lanjutkan?",
      confirmLabel: "Ya, Hapus",
      danger: true,
    });
    if (!ok) return;

    setDeletingKey(cat.id);
    try {
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal menghapus kategori.");
      showToast(`Kategori "${cat.nama}" dihapus.`, "success");
      await onRefreshAfterMutation();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus kategori.", "error");
    } finally {
      setDeletingKey(null);
    }
  };

  const openNewCandidate = () => {
    setCandId("");
    const defaultCat = categories[0]?.id || "";
    setCandKategoriId(defaultCat);
    const countInCat = candidates.filter((c) => c.kategoriId === defaultCat).length;
    setCandNomor(String(countInCat + 1).padStart(2, "0"));
    setCandNama("");
    setCandAsal("");
    setCandJudul("");
    setCandDesk("");
    setCandFotoUrl("");
    setCandFotoBase64("");
    setCandVideoUrl("");
    setCandAktif(true);
    setCandModalOpen(true);
  };

  const openEditCandidate = (cand: AdminCandidate) => {
    setCandId(cand.id);
    setCandKategoriId(cand.kategoriId);
    setCandNomor(cand.nomorUrut);
    setCandNama(cand.nama);
    setCandAsal(cand.asal);
    setCandJudul(cand.judulKarya);
    setCandDesk(cand.deskripsi);
    setCandFotoUrl(cand.fotoUrl);
    setCandFotoBase64("");
    setCandVideoUrl(cand.videoUrl);
    setCandAktif(cand.aktif);
    setCandModalOpen(true);
  };

  const handleCandidatePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    try {
      const { dataUrl, sizeKb } = await compressImageToDataUrl(file, {
        maxDimension: 1800,
        quality: 0.86,
      });
      setCandFotoBase64(dataUrl);
      showToast(`Foto karya siap diunggah ke Google Drive (~${sizeKb} KB).`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memproses foto.", "error");
    } finally {
      setCompressingPhoto(false);
    }
  };

  const handleSaveCandidate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingCand) return;
    setSavingCand(true);
    try {
      const res = await fetch("/api/admin/candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: candId,
          kategoriId: candKategoriId,
          nomorUrut: candNomor.trim(),
          nama: candNama.trim(),
          asal: candAsal.trim(),
          judulKarya: candJudul.trim(),
          deskripsi: candDesk.trim(),
          fotoUrl: candFotoUrl.trim(),
          fotoBase64: candFotoBase64,
          videoUrl: candVideoUrl.trim(),
          aktif: candAktif,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal menyimpan kandidat.");
      showToast(candId ? "Data kandidat diperbarui." : "Kandidat baru berhasil ditambahkan.", "success");
      setCandModalOpen(false);
      await onRefreshAfterMutation();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan kandidat.", "error");
    } finally {
      setSavingCand(false);
    }
  };

  const handleDeleteCandidate = async (cand: AdminCandidate) => {
    const ok = await confirm({
      title: `Hapus Kandidat "${cand.nama}"?`,
      message:
        "Jika kandidat sudah memiliki riwayat transaksi, sistem otomatis menonaktifkannya (arsip aman) agar rekap keuangan tetap utuh.",
      confirmLabel: "Ya, Lanjutkan",
      danger: true,
    });
    if (!ok) return;

    setDeletingKey(cand.id);
    try {
      const res = await fetch(`/api/admin/candidates?id=${encodeURIComponent(cand.id)}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        data?: { softArchived?: boolean; message?: string };
        error?: string;
      };
      if (!res.ok || !json.ok) throw new Error(json.error || "Gagal menghapus kandidat.");
      showToast(
        json.data?.softArchived
          ? json.data.message || "Kandidat dinonaktifkan demi keutuhan data transaksi."
          : `Kandidat "${cand.nama}" berhasil dihapus.`,
        "success"
      );
      await onRefreshAfterMutation();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus kandidat.", "error");
    } finally {
      setDeletingKey(null);
    }
  };

  const visibleCandidates =
    filterCatId === "ALL"
      ? candidates
      : candidates.filter((c) => c.kategoriId === filterCatId);
  const parsedCandVideo = parseVideoSource(candVideoUrl);

  return (
    <div className="space-y-8">
      {/* BAGIAN 1: KATEGORI */}
      <section className="editorial-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F7F3EB]">Daftar Kategori Lomba</h2>
            <p className="text-xs text-[#B3A899]">
              Atur kategori (misal: Fotografi, News Presenter) dan jenis medianya.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCategory}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B0A09] hover:bg-[#E8C96D]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Kategori</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const Icon = cat.tipeMedia === "video" ? Tv : Camera;
            const countCand = candidates.filter((c) => c.kategoriId === cat.id).length;
            return (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0B0A09] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 text-[11px] font-semibold text-[#E8C96D]">
                      <Icon className="h-3 w-3" />
                      <span>{cat.id}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        cat.aktif
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-white/10 text-[#B3A899]"
                      }`}
                    >
                      {cat.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <h3 className="font-display mt-2.5 text-lg font-bold text-[#F7F3EB]">
                    {cat.nama}
                  </h3>
                  <p className="mt-1 text-xs text-[#B3A899]">{cat.deskripsi || "Tanpa deskripsi"}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                  <span className="font-mono-tabular text-[#B3A899]">
                    {countCand} kandidat • Urutan #{cat.urutan}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-[#F7F3EB] hover:border-[#D4AF37]/40"
                      aria-label={`Edit kategori ${cat.nama}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingKey === cat.id}
                      onClick={() => handleDeleteCategory(cat)}
                      className="rounded-lg border border-[#B91C1C]/35 bg-[#B91C1C]/10 p-1.5 text-[#FCA5A5] hover:bg-[#B91C1C] hover:text-white disabled:opacity-40"
                      aria-label={`Hapus kategori ${cat.nama}`}
                    >
                      {deletingKey === cat.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* BAGIAN 2: KANDIDAT */}
      <section className="editorial-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F7F3EB]">Daftar Kandidat & Karya</h2>
            <p className="text-xs text-[#B3A899]">
              Upload foto karya langsung ke Google Drive atau tempel tautan URL/Drive, serta link video News Presenter.
            </p>
          </div>
          <button
            type="button"
            disabled={categories.length === 0}
            onClick={openNewCandidate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DC2626] disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Kandidat</span>
          </button>
        </div>

        {/* Filter Kategori */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCatId("ALL")}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              filterCatId === "ALL"
                ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                : "border-white/10 bg-[#0B0A09] text-[#B3A899]"
            }`}
          >
            Semua ({candidates.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCatId(cat.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                filterCatId === cat.id
                  ? "border-[#D4AF37] bg-[#D4AF37] text-[#0B0A09]"
                  : "border-white/10 bg-[#0B0A09] text-[#B3A899]"
              }`}
            >
              {cat.nama} ({candidates.filter((c) => c.kategoriId === cat.id).length})
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleCandidates.map((cand) => {
            const imgSrc = normalizeImageUrl(cand.fotoUrl);
            return (
              <div
                key={cand.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0B0A09] p-4 sm:flex-row"
              >
                <div className="flex gap-3.5">
                  <button
                    type="button"
                    onClick={() => imgSrc && onPreviewImage(imgSrc, `${cand.nama} — ${cand.judulKarya}`)}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#D4AF37]/25 bg-[#141210]"
                    title="Lihat foto karya penuh"
                  >
                    {imgSrc ? (
                      <img src={imgSrc} alt={cand.nama} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono-tabular text-xs text-[#E8C96D]">
                        #{cand.nomorUrut}
                      </div>
                    )}
                  </button>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-tabular rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#E8C96D]">
                        No. {cand.nomorUrut}
                      </span>
                      <span className="text-[11px] text-[#B3A899]">{cand.kategoriNama}</span>
                      {!cand.aktif && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#FCA5A5]">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#F7F3EB]">{cand.nama}</h3>
                    <p className="text-xs text-[#B3A899]">{cand.judulKarya || cand.asal || "-"}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                      <span className="font-mono-tabular font-semibold text-[#E8C96D]">
                        {formatNumber(cand.totalVotes)} suara sah
                      </span>
                      {cand.videoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewVideo(
                              cand.videoUrl,
                              cand.judulKarya || cand.nama,
                              `No. ${cand.nomorUrut} — ${cand.nama}`
                            )
                          }
                          className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                        >
                          <Play className="h-3 w-3" />
                          <span>Putar Video</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2 sm:flex-col sm:justify-start">
                  <button
                    type="button"
                    onClick={() => openEditCandidate(cand)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F7F3EB] hover:border-[#D4AF37]/40"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingKey === cand.id}
                    onClick={() => handleDeleteCandidate(cand)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#B91C1C]/35 bg-[#B91C1C]/10 px-3 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#B91C1C] hover:text-white disabled:opacity-40"
                  >
                    {deletingKey === cand.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MODAL FORM KATEGORI */}
      {catModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => !savingCat && setCatModalOpen(false)}
        >
          <div
            className="editorial-card w-full max-w-lg rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#F7F3EB]">
                {catId ? `Edit Kategori (${catId})` : "Tambah Kategori Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1.5 text-[#B3A899] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  value={catNama}
                  onChange={(e) => setCatNama(e.target.value)}
                  placeholder="Contoh: Fotografi / News Presenter"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Tipe Media Utama</label>
                  <select
                    value={catTipe}
                    onChange={(e) => setCatTipe(e.target.value as MediaType)}
                    className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F7F3EB]"
                  >
                    <option value="photo">Foto Karya (Lightbox Zoom)</option>
                    <option value="video">Video (YouTube/IG/Drive)</option>
                    <option value="both">Foto + Video Keduanya</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Urutan Tampil</label>
                  <input
                    type="number"
                    min={1}
                    value={catUrutan}
                    onChange={(e) => setCatUrutan(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={catDesk}
                  onChange={(e) => setCatDesk(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#F7F3EB]">
                <input
                  type="checkbox"
                  checked={catAktif}
                  onChange={(e) => setCatAktif(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Tampilkan kategori ini di halaman publik</span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingCat}
                  onClick={() => setCatModalOpen(false)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#F7F3EB]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0B0A09] hover:bg-[#E8C96D] disabled:opacity-50"
                >
                  {savingCat && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Simpan Kategori</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FORM KANDIDAT */}
      {candModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !savingCand && setCandModalOpen(false)}
        >
          <div
            className="editorial-card flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/20 px-6 py-4">
              <h3 className="font-display text-xl font-bold text-[#F7F3EB]">
                {candId ? `Edit Kandidat (${candId})` : "Tambah Kandidat Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setCandModalOpen(false)}
                className="rounded-lg p-1.5 text-[#B3A899] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCandidate} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Kategori *</label>
                  <select
                    required
                    value={candKategoriId}
                    onChange={(e) => setCandKategoriId(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F7F3EB]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Nomor Urut *</label>
                  <input
                    type="text"
                    required
                    value={candNomor}
                    onChange={(e) => setCandNomor(e.target.value)}
                    placeholder="01"
                    className="font-mono-tabular w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Nama Kandidat *</label>
                  <input
                    type="text"
                    required
                    value={candNama}
                    onChange={(e) => setCandNama(e.target.value)}
                    placeholder="Nama peserta / tim"
                    className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Asal Instansi / Sekolah</label>
                  <input
                    type="text"
                    value={candAsal}
                    onChange={(e) => setCandAsal(e.target.value)}
                    placeholder="Universitas / SMA / Komunitas"
                    className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Judul Karya</label>
                <input
                  type="text"
                  value={candJudul}
                  onChange={(e) => setCandJudul(e.target.value)}
                  placeholder="Contoh: Lentera Pagi di Dermaga Tua"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F7F3EB]">Deskripsi Singkat Karya / Profil</label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={candDesk}
                  onChange={(e) => setCandDesk(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB]"
                />
              </div>

              {/* Foto Karya: Upload ke Google Drive ATAU Tempel Link URL */}
              <div className="space-y-2.5 rounded-xl border border-[#D4AF37]/25 bg-[#141210] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#E8C96D]">
                    Foto Karya / Profil (Upload ke Drive atau Tempel Link)
                  </label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleCandidatePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={compressingPhoto}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/25"
                  >
                    {compressingPhoto ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    <span>Upload Foto ke Drive</span>
                  </button>
                </div>

                <input
                  type="url"
                  value={candFotoUrl}
                  onChange={(e) => {
                    setCandFotoUrl(e.target.value);
                    setCandFotoBase64("");
                  }}
                  placeholder="Atau tempel link gambar / link share Google Drive di sini..."
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2 text-xs text-[#F7F3EB] placeholder:text-[#B3A899]/50"
                />

                {(candFotoBase64 || candFotoUrl) && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={candFotoBase64 || normalizeImageUrl(candFotoUrl)}
                      alt="Pratinjau foto kandidat"
                      className="h-16 w-24 rounded-lg border border-white/10 object-cover"
                    />
                    <span className="text-[11px] text-[#B3A899]">
                      {candFotoBase64
                        ? "Foto baru akan diunggah otomatis ke folder Google Drive saat disimpan."
                        : "Pratinjau foto dari URL tersimpan."}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#141210] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#F7F3EB]">
                    Link Video News Presenter (Google Drive / YouTube / IG Reels)
                  </label>
                  {parsedCandVideo && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewVideo(
                          candVideoUrl,
                          candJudul || candNama || "Tes Putar Video",
                          `Pratinjau ${parsedCandVideo.label}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-semibold text-[#E8C96D] hover:bg-[#D4AF37]/25"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Tes Putar Video</span>
                    </button>
                  )}
                </div>

                <input
                  type="url"
                  value={candVideoUrl}
                  onChange={(e) => setCandVideoUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing atau link YouTube"
                  className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-2.5 text-sm text-[#F7F3EB] placeholder:text-[#B3A899]/50"
                />

                {parsedCandVideo && (
                  <div className="space-y-2">
                    <div
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        parsedCandVideo.canPlayInline
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                          : "border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#E8C96D]"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {parsedCandVideo.canPlayInline
                          ? `Link ${parsedCandVideo.label} terdeteksi — video siap diputar langsung (inline) di halaman web.`
                          : `Link ${parsedCandVideo.label} terdeteksi — dibuka melalui tombol tautan resmi.`}
                      </span>
                    </div>

                    {parsedCandVideo.platform === "gdrive" && (
                      <div className="flex items-start gap-2 rounded-lg border border-[#D4AF37]/25 bg-[#0B0A09] px-3 py-2 text-[11px] leading-relaxed text-[#B3A899]">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                        <span>
                          Pastikan izin file video di Google Drive disetel ke{" "}
                          <strong className="text-[#F7F3EB]">
                            Siapa saja yang memiliki link → Pelihat (Anyone with the link → Viewer)
                          </strong>{" "}
                          agar penonton bisa memutarnya langsung di web. Thumbnail video juga otomatis terisi jika foto kosong.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#F7F3EB]">
                <input
                  type="checkbox"
                  checked={candAktif}
                  onChange={(e) => setCandAktif(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Kandidat aktif & tampil di halaman voting publik</span>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
                <button
                  type="button"
                  disabled={savingCand}
                  onClick={() => setCandModalOpen(false)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#F7F3EB]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCand || compressingPhoto}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                >
                  {savingCand && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Simpan Kandidat</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
