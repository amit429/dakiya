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

  const stop = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
  }, []);

  const start = useCallback(
    async (request: ResearchRequestInput) => {
      stop();
      const abort = new AbortController();
      controller.current = abort;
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
          dispatch({
            type: 'fail',
            at: Date.now(),
            code: body?.code ?? `http_${response.status}`,
            message: body?.message ?? 'The search could not start.',
          });
          return;
        }

        let finished = false;
        for await (const raw of readLines(response.body)) {
          const event = raw as RunEvent;
          dispatch({ type: 'event', event, at: Date.now() });
          if (event.type === 'run.finished') {
            finished = true;
            if (settingsStore.get().saveHistory) saveResult(event.result);
          }
          if (event.type === 'run.failed') finished = true;
        }
        if (!finished) {
          dispatch({
            type: 'fail',
            at: Date.now(),
            code: 'disconnected',
            message: 'The connection dropped.',
          });
        }
      } catch (error) {
        if (abort.signal.aborted) {
          dispatch({
            type: 'fail',
            at: Date.now(),
            code: 'cancelled',
            message: 'You stopped the search.',
          });
        } else {
          console.error(error);
          dispatch({
            type: 'fail',
            at: Date.now(),
            code: 'network',
            message: 'Lost the connection to the server.',
          });
        }
      } finally {
        if (controller.current === abort) controller.current = null;
      }
    },
    [stop],
  );

  useEffect(() => stop, [stop]);

  return { state, start, stop };
}
