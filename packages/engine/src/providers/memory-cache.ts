import type { Cache } from './types';

interface Entry {
  value: unknown;
  expiresAt: number;
}

/**
 * A small least-recently-used cache with expiry.
 * Lives in server memory, so it resets on restart; swap in Redis when running more than one server.
 */
export class MemoryCache implements Cache {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly maxEntries = 500,
    private readonly now: () => number = Date.now,
  ) {}

  get<T>(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}

/** A cache that stores nothing, for tests and one-off command-line runs. */
export class NoCache implements Cache {
  get<T>(): T | undefined {
    return undefined;
  }
  set(): void {}
}
