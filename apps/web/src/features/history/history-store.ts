'use client';

import { z } from 'zod';
import type { ResearchResult } from '@dakiya/engine/types';
import { createLocalStore } from '@/lib/local-store';

const MAX_SAVED = 25;

// Results come from our own server, so the stored shape is trusted after a light check.
const EntrySchema = z.custom<ResearchResult>(
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    typeof (v as ResearchResult).id === 'string' &&
    typeof (v as ResearchResult).createdAt === 'string' &&
    Array.isArray((v as ResearchResult).people),
);

export const historyStore = createLocalStore(
  'dakiya.history.v1',
  z.array(EntrySchema).catch([]),
  [],
);

export const useHistory = () => historyStore.use();

export function saveResult(result: ResearchResult) {
  historyStore.set((list) =>
    [result, ...list.filter((r) => r.id !== result.id)].slice(0, MAX_SAVED),
  );
}

export function removeResult(id: string) {
  historyStore.set((list) => list.filter((r) => r.id !== id));
}

export function findResult(id: string): ResearchResult | undefined {
  return historyStore.get().find((r) => r.id === id);
}

/** Drop searches older than the retention window. 0 keeps everything. */
export function pruneHistory(retentionDays: number, now = Date.now()) {
  if (!retentionDays) return;
  const cutoff = now - retentionDays * 24 * 60 * 60 * 1000;
  const list = historyStore.get();
  const kept = list.filter((r) => Date.parse(r.createdAt) >= cutoff);
  if (kept.length !== list.length) historyStore.set(kept);
}
