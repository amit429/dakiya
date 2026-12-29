'use client';

import { useSyncExternalStore } from 'react';
import type { z } from 'zod';

/**
 * A tiny typed store backed by localStorage. Everything a person saves lives in
 * their own browser: there are no accounts and nothing is sent to the server.
 */
export interface LocalStore<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  reset(): void;
  subscribe(listener: () => void): () => void;
  use(): T;
}

export function createLocalStore<S extends z.ZodType>(
  key: string,
  schema: S,
  fallback: z.infer<S>,
): LocalStore<z.infer<S>> {
  type T = z.infer<S>;
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } | null = null;

  const read = (): T => {
    if (typeof window === 'undefined') return fallback;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return cache?.value ?? fallback;
    }
    if (cache && cache.raw === raw) return cache.value;
    let value = fallback;
    if (raw) {
      try {
        const parsed = schema.safeParse(JSON.parse(raw));
        if (parsed.success) value = parsed.data;
      } catch {
        // Corrupt entry: fall back to defaults.
      }
    }
    cache = { raw, value };
    return value;
  };

  const emit = () => listeners.forEach((l) => l());

  const store: LocalStore<T> = {
    get: read,
    set(next) {
      const value = typeof next === 'function' ? (next as (p: T) => T)(read()) : next;
      const raw = JSON.stringify(value);
      try {
        window.localStorage.setItem(key, raw);
      } catch {
        // Storage full or blocked: keep the value for this tab only.
      }
      cache = { raw, value };
      emit();
    },
    reset() {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore.
      }
      cache = null;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key || e.key === null) listener();
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', onStorage);
      };
    },
    use() {
      return useSyncExternalStore(store.subscribe, read, () => fallback);
    },
  };
  return store;
}

/** True after the first client render, so stored values can be shown without a hydration mismatch. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
