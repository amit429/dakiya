import 'server-only';
import { loadRootEnv } from './env';

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until the next search is allowed, when blocked. */
  retryAfter: number;
}

/**
 * Sliding-window limit kept in memory. Good enough for one instance;
 * swap for a shared store if the app ever runs on several.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  take(key: string): RateLimitResult {
    if (this.limit <= 0) return { ok: true, remaining: Infinity, retryAfter: 0 };
    const now = this.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      const retryAfter = Math.ceil((recent[0]! + this.windowMs - now) / 1000);
      return { ok: false, remaining: 0, retryAfter };
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) this.sweep(now);
    return { ok: true, remaining: this.limit - recent.length, retryAfter: 0 };
  }

  private sweep(now: number) {
    for (const [key, times] of this.hits) {
      if (times.every((t) => now - t >= this.windowMs)) this.hits.delete(key);
    }
  }
}

const globalForLimiter = globalThis as unknown as { dakiyaLimiter?: RateLimiter };

export function getRateLimiter(): RateLimiter {
  loadRootEnv();
  const perHour = Number.parseInt(process.env.RATE_LIMIT_PER_HOUR ?? '10', 10);
  globalForLimiter.dakiyaLimiter ??= new RateLimiter(
    Number.isFinite(perHour) ? perHour : 10,
    60 * 60 * 1000,
  );
  return globalForLimiter.dakiyaLimiter;
}

/** Best-effort client address behind a proxy such as Cloud Run or Vercel. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || headers.get('x-real-ip') || 'local';
}
