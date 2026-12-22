/**
 * Kompresi gambar ringan di browser menggunakan Canvas sebelum dikirim ke Google Apps Script -> Google Drive.
 * Menjaga bukti transfer dan foto karya tetap tajam namun ringan (< 1.5 MB) agar bebas gagal kirim.
 */
export async function compressImageToDataUrl(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<{ dataUrl: string; sizeKb: number }> {
  const maxDimension = options?.maxDimension ?? 1400;
  const quality = options?.quality ?? 0.82;

  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, atau WEBP).");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Ukuran file terlalu besar (maksimal 15 MB sebelum kompresi).");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("File gambar tidak valid atau rusak."));
    el.src = rawDataUrl;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pemrosesan gambar.");
  }

  // Latar belakang putih halus untuk PNG transparan saat disimpan ke JPEG
  ctx.fillStyle = "#12100E";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const outputType = file.type === "image/png" && file.size < 450 * 1024 ? "image/png" : "image/jpeg";
  const compressed = canvas.toDataURL(outputType, quality);
  const sizeKb = Math.round((compressed.length * 3) / 4 / 1024);

  return { dataUrl: compressed, sizeKb };
}
