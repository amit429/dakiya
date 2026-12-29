import { ResearchError, ResearchRequestSchema, runResearch, type RunEvent } from '@dakiya/engine';
import { getEngine } from '@/server/engine';
import { clientKey, getRateLimiter } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Start a search. The response is newline-delimited JSON: one RunEvent per line,
 * ending with run.finished or run.failed. Closing the request stops the search.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = ResearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: 'invalid_request', message: parsed.error.issues[0]?.message ?? 'Check the form.' },
      { status: 400 },
    );
  }

  const limit = getRateLimiter().take(clientKey(request.headers));
  if (!limit.ok) {
    return Response.json(
      {
        code: 'rate_limited',
        message: `That's a lot of searches. Try again in ${Math.ceil(limit.retryAfter / 60)} min.`,
      },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
    );
  }

  const engine = getEngine();
  const encoder = new TextEncoder();
  const abort = new AbortController();
  request.signal.addEventListener('abort', () => abort.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (event: RunEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
        }
      };
      try {
        await runResearch(parsed.data, engine.depsForRun(), {
          onEvent: send,
          signal: abort.signal,
        });
      } catch (error) {
        // ResearchError has already been streamed as run.failed.
        if (!(error instanceof ResearchError)) {
          console.error('research failed', error);
          send({ type: 'run.failed', code: 'internal', message: 'Something broke on our side.' });
        }
      } finally {
        open = false;
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
