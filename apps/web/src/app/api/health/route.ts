import { getEngine } from '@/server/engine';

export const dynamic = 'force-dynamic';

/** Liveness check for the host. Says which keys are set, never their values. */
export function GET() {
  const { status } = getEngine();
  return Response.json({ ok: true, gemini: status.gemini, lurkapi: status.lurkapi });
}
