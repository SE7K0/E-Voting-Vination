export class GasConfigError extends Error {
  readonly code = "GAS_NOT_CONFIGURED";
  constructor(message: string) {
    super(message);
    this.name = "GasConfigError";
  }
}

export class GasUpstreamError extends Error {
  readonly status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "GasUpstreamError";
    this.status = status;
  }
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const serverCache = new Map<string, CacheEntry<unknown>>();

export function invalidatePublicCache(): void {
  serverCache.clear();
}

function getGasConfig(): { url: string; secret: string } {
  const url = (process.env.GAS_WEBAPP_URL || "").trim();
  const secret = (process.env.GAS_SHARED_SECRET || "").trim();

  if (!url || url.includes("GANTI_DENGAN_ID_DEPLOY_ANDA") || !url.startsWith("https://")) {
    throw new GasConfigError(
      "Backend Google Apps Script belum dihubungkan. Isi GAS_WEBAPP_URL dan GAS_SHARED_SECRET pada Environment Variables (.env.local atau Vercel)."
    );
  }
  if (!secret || secret === "ganti-dengan-kode-rahasia-panjang-vination5") {
    throw new GasConfigError(
      "GAS_SHARED_SECRET belum dikonfigurasi. Samakan nilainya dengan Script Property di Google Apps Script."
    );
  }

  return { url, secret };
}

export async function callGas<T>(
  action: string,
  payload: Record<string, unknown> = {},
  options?: { cacheKey?: string; ttlMs?: number; skipCache?: boolean }
): Promise<T> {
  const { url, secret } = getGasConfig();

  if (options?.cacheKey && !options.skipCache) {
    const cached = serverCache.get(options.cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as T;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 28000);

  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify({
        action,
        secret,
        payload,
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: { ok?: boolean; data?: T; error?: string };
    try {
      parsed = JSON.parse(rawText) as { ok?: boolean; data?: T; error?: string };
    } catch {
      throw new GasUpstreamError(
        "Respons dari Google Apps Script bukan JSON valid. Pastikan akses Web App di-deploy untuk 'Anyone' (Siapa saja).",
        502
      );
    }

    if (!parsed.ok) {
      throw new GasUpstreamError(parsed.error || "Terjadi kesalahan pada backend Google Apps Script.", 400);
    }

    const result = parsed.data as T;
    if (options?.cacheKey && options.ttlMs && options.ttlMs > 0) {
      serverCache.set(options.cacheKey, {
        value: result,
        expiresAt: Date.now() + options.ttlMs,
      });
    }

    return result;
  } catch (err) {
    if (err instanceof GasConfigError || err instanceof GasUpstreamError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new GasUpstreamError("Koneksi ke Google Apps Script melebihi batas waktu. Coba lagi sebentar.", 504);
    }
    throw new GasUpstreamError(
      err instanceof Error ? err.message : "Gagal terhubung ke server Google Apps Script.",
      502
    );
  } finally {
    clearTimeout(timeout);
  }
}
