'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { ResearchRequestInput, RunEvent } from '@dakiya/engine/types';
import { saveResult } from '@/features/history/history-store';
import { settingsStore } from '@/features/settings/settings-store';
import { initialRunState, runReducer } from './run-state';

/** Read a newline-delimited JSON stream, one parsed object per line. */
async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) yield JSON.parse(line);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) yield JSON.parse(buffer);
}

/** Start a search on the server and follow its progress as it streams in. */
export function useResearchStream() {
  const [state, dispatch] = useReducer(runReducer, undefined, initialRunState);
  const controller = useRef<AbortController | null>(null);

  /** Stop the current search. Its request can no longer change what is shown. */
  const stop = useCallback(() => {
    const current = controller.current;
    if (!current) return;
    controller.current = null;
    current.abort();
    dispatch({
      type: 'fail',
      at: Date.now(),
      code: 'cancelled',
      message: 'You stopped the search.',
    });
  }, []);

  const start = useCallback(async (request: ResearchRequestInput) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    // Only the latest search may update state; an older one finishing late is ignored.
    const live = () => controller.current === abort;
    const fail = (code: string, message: string) => {
      if (live()) dispatch({ type: 'fail', at: Date.now(), code, message });
    };
    dispatch({ type: 'connect', at: Date.now() });

    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: abort.signal,
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        fail(
          body?.code ?? `http_${response.status}`,
          body?.message ?? 'The search could not start.',
        );
        return;
      }

      let finished = false;
      for await (const raw of readLines(response.body)) {
        if (!live()) return;
        const event = raw as RunEvent;
        dispatch({ type: 'event', event, at: Date.now() });
        if (event.type === 'run.finished') {
          finished = true;
          if (settingsStore.get().saveHistory) saveResult(event.result);
        }
        if (event.type === 'run.failed') finished = true;
      }
      if (!finished) fail('disconnected', 'The connection dropped.');
    } catch (error) {
      if (!abort.signal.aborted) {
        console.error(error);
        fail('network', 'Lost the connection to the server.');
      }
    } finally {
      if (live()) controller.current = null;
    }
  }, []);

  // Leaving the page stops the search on the server too.
  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
    },
    [],
  );

  return { state, start, stop };
}
