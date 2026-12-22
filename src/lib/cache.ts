/**
 * Client-Side In-Memory Cache Store (Standar ZettBOT Bagian 9 #6)
 * - Perpindahan antar menu instan (0 detik tanpa loading berulang).
 * - Invalidasi otomatis terarah saat ada mutasi data (Tambah / Edit / Hapus).
 * - Dilengkapi fungsi clearAll() untuk tombol "Refresh Data" paksa.
 */

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

class MemoryCacheStore {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    return entry.data as T;
  }

  set<T>(key: string, data: T): void {
    this.store.set(key, { data, updatedAt: Date.now() });
  }

  invalidate(prefix: string): void {
    for (const key of Array.from(this.store.keys())) {
      if (key === prefix || key.startsWith(`${prefix}:`)) {
        this.store.delete(key);
      }
    }
  }

  invalidateMany(prefixes: string[]): void {
    prefixes.forEach((p) => this.invalidate(p));
  }

  clearAll(): void {
    this.store.clear();
  }
}

export const monetraCache = new MemoryCacheStore();
