const DEFAULT_TTL_MS = 5 * 60 * 1000;

class TTLCache {
  constructor(ttlMs = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() - entry.storedAt > this.ttlMs) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value) {
    this.store.set(key, { value, storedAt: Date.now() });
    return value;
  }

  clear() {
    this.store.clear();
  }
}

export const cache = new TTLCache(DEFAULT_TTL_MS);
