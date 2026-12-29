import { z } from 'zod';
import type { Page } from '../types';
import { parseHtml } from './html';
import type { LinkedInCompany, LinkedInProfile, PublicDataApi } from './types';

const BASE_URL = 'https://api.lurkapi.com';

export class LurkApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LurkApiError';
  }
}

const nullableString = z
  .string()
  .nullish()
  .transform((v) => v ?? null);

const ProfileSchema = z.object({
  url: z.string().optional(),
  name: nullableString,
  headline: nullableString,
  location: nullableString,
  experienceHidden: z.boolean().nullish(),
  experience: z
    .array(
      z.object({
        title: nullableString,
        company: nullableString,
        companyUrl: nullableString,
        startDate: nullableString,
        endDate: nullableString,
      }),
    )
    .nullish(),
});

const CompanySchema = z.object({
  url: z.string().optional(),
  name: nullableString,
  website: nullableString,
  description: nullableString,
  industry: nullableString,
});

const ScrapeSchema = z.object({
  url: z.string().optional(),
  title: nullableString,
  content: z.string().nullish(),
  content_type: nullableString,
});

const Envelope = z.object({
  success: z.boolean(),
  credits_charged: z.number().nullish(),
  code: z.string().optional(),
  error: z.string().optional(),
});

export interface LurkApiOptions {
  apiKey: string;
  maxCreditsPerPage: number;
  fetchImpl?: typeof fetch;
}

/** Client for LurkAPI (https://lurkapi.com). Keys stay on the server. */
export class LurkApiClient implements PublicDataApi {
  private spent = 0;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: LurkApiOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get creditsUsed(): number {
    return this.spent;
  }

  async profile(url: string, signal: AbortSignal): Promise<LinkedInProfile | null> {
    const body = await this.call('/v1/linkedin/profile', { url }, signal);
    if (!body) return null;
    const p = ProfileSchema.parse(body);
    return {
      url: p.url ?? url,
      name: p.name,
      headline: p.headline,
      location: p.location,
      experienceHidden: p.experienceHidden ?? false,
      experience: p.experience ?? [],
    };
  }

  async company(url: string, signal: AbortSignal): Promise<LinkedInCompany | null> {
    const body = await this.call('/v1/linkedin/company', { url }, signal);
    if (!body) return null;
    const c = CompanySchema.parse(body);
    return {
      url: c.url ?? url,
      name: c.name,
      website: c.website,
      description: c.description,
      industry: c.industry,
    };
  }

  async scrape(url: string, signal: AbortSignal): Promise<Page | null> {
    const body = await this.call(
      '/v1/web/scrape',
      { url, format: 'html', max_credits: String(this.options.maxCreditsPerPage) },
      signal,
    );
    if (!body) return null;
    const s = ScrapeSchema.parse(body);
    if (!s.content) return null;
    const finalUrl = s.url ?? url;
    const parsed = parseHtml(s.content, finalUrl);
    return {
      url: finalUrl,
      title: s.title ?? parsed.title ?? finalUrl,
      text: parsed.text,
      via: 'lurkapi',
      kind: 'html',
    };
  }

  /**
   * Returns the parsed body, or null for "nothing to see" answers (private, not found, too costly).
   * Throws for problems the caller should report, such as a bad key or no credits left.
   */
  private async call(
    path: string,
    params: Record<string, string>,
    signal: AbortSignal,
    attempt = 0,
  ): Promise<unknown> {
    const query = new URLSearchParams(params);
    const res = await this.fetchImpl(`${BASE_URL}${path}?${query}`, {
      headers: { 'x-api-key': this.options.apiKey, accept: 'application/json' },
      signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
    });
    const body: unknown = await res.json().catch(() => ({}));
    const envelope = Envelope.safeParse(body);
    if (envelope.success && envelope.data.credits_charged)
      this.spent += envelope.data.credits_charged;
    if (res.ok && envelope.success && envelope.data.success) return body;

    const code = (envelope.success && envelope.data.code) || `http_${res.status}`;
    const message = (envelope.success && envelope.data.error) || `LurkAPI answered ${res.status}`;

    if (['not_public', 'not_found', 'over_max_credits', 'invalid_params'].includes(code))
      return null;
    if ((res.status === 429 && code === 'rate_limited') || res.status >= 500) {
      if (attempt < 2 && !signal.aborted) {
        const wait = Math.min(10, Number(res.headers.get('retry-after') ?? 2 + attempt * 3));
        await sleep(wait * 1000, signal);
        return this.call(path, params, signal, attempt + 1);
      }
    }
    throw new LurkApiError(code, res.status, message);
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}
