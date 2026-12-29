import robotsParser from 'robots-parser';
import type { Page } from '../types';
import { parseHtml } from './html';
import type { FetchOutcome, PageFetcher, PublicDataApi } from './types';

const MAX_BYTES = 4 * 1024 * 1024;
const PAGE_TIMEOUT_MS = 12_000;
const BLOCKED_STATUSES = new Set([401, 403, 406, 429, 451, 503]);

type Robots = ReturnType<typeof robotsParser> | null;

export interface WebFetcherOptions {
  userAgent: string;
  /** Used for pages that refuse our own requests. */
  fallback?: PublicDataApi | null;
  fetchImpl?: typeof fetch;
}

/**
 * Fetches public pages politely: obeys robots.txt, times out, caps size,
 * and only falls back to LurkAPI when a site blocks plain requests.
 */
export class WebFetcher implements PageFetcher {
  private readonly robots = new Map<string, Promise<Robots>>();
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: WebFetcherOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async fetchPage(url: string, signal: AbortSignal): Promise<FetchOutcome> {
    if (/(^|\.)linkedin\.com$/i.test(safeHost(url)))
      return { ok: false, url, reason: 'unsupported' };
    if (!(await this.allowed(url, signal))) return { ok: false, url, reason: 'robots' };

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          'user-agent': this.options.userAgent,
          accept: 'text/html,application/xhtml+xml,application/pdf,text/plain;q=0.8,*/*;q=0.5',
        },
        redirect: 'follow',
        signal: AbortSignal.any([signal, AbortSignal.timeout(PAGE_TIMEOUT_MS)]),
      });
    } catch {
      if (signal.aborted) return { ok: false, url, reason: 'error' };
      return this.viaFallback(url, signal, 'error');
    }

    if (response.status === 404 || response.status === 410)
      return { ok: false, url, reason: 'not_found' };
    if (BLOCKED_STATUSES.has(response.status)) return this.viaFallback(url, signal, 'blocked');
    if (!response.ok) return { ok: false, url, reason: 'error' };

    const type = (response.headers.get('content-type') ?? '').toLowerCase();
    const bytes = await readCapped(response);
    if (!bytes) return { ok: false, url, reason: 'error' };
    const finalUrl = response.url || url;

    if (type.includes('application/pdf') || /\.pdf($|\?)/i.test(finalUrl)) {
      const page = await pdfPage(finalUrl, bytes);
      return page ? { ok: true, page } : { ok: false, url, reason: 'unsupported' };
    }
    const body = new TextDecoder().decode(bytes);
    if (type.includes('text/plain')) {
      return {
        ok: true,
        page: { url: finalUrl, title: finalUrl, text: body, via: 'direct', kind: 'text' },
      };
    }
    if (!type.includes('html') && !/^\s*</.test(body))
      return { ok: false, url, reason: 'unsupported' };

    const parsed = parseHtml(body, finalUrl);
    // Pages built entirely in the browser come back nearly empty; let LurkAPI render them.
    if (parsed.text.length < 200) return this.viaFallback(url, signal, 'blocked');
    return {
      ok: true,
      page: {
        url: finalUrl,
        title: parsed.title || finalUrl,
        text: parsed.text,
        via: 'direct',
        kind: 'html',
      },
    };
  }

  /** Links on a page, for finding team, press and blog pages. */
  async fetchLinks(
    url: string,
    signal: AbortSignal,
  ): Promise<{ page: Page | null; links: { href: string; text: string }[] }> {
    if (!(await this.allowed(url, signal))) return { page: null, links: [] };
    try {
      const response = await this.fetchImpl(url, {
        headers: { 'user-agent': this.options.userAgent, accept: 'text/html' },
        signal: AbortSignal.any([signal, AbortSignal.timeout(PAGE_TIMEOUT_MS)]),
      });
      if (!response.ok) return { page: null, links: [] };
      const bytes = await readCapped(response);
      if (!bytes) return { page: null, links: [] };
      const finalUrl = response.url || url;
      const parsed = parseHtml(new TextDecoder().decode(bytes), finalUrl);
      return {
        page: {
          url: finalUrl,
          title: parsed.title || finalUrl,
          text: parsed.text,
          via: 'direct',
          kind: 'html',
        },
        links: parsed.links,
      };
    } catch {
      return { page: null, links: [] };
    }
  }

  /** URLs listed in a site's sitemap, one level of sitemap index deep. */
  async sitemapUrls(origin: string, signal: AbortSignal, limit = 400): Promise<string[]> {
    const read = async (url: string): Promise<string> => {
      try {
        const res = await this.fetchImpl(url, {
          headers: { 'user-agent': this.options.userAgent },
          signal: AbortSignal.any([signal, AbortSignal.timeout(PAGE_TIMEOUT_MS)]),
        });
        if (!res.ok) return '';
        const bytes = await readCapped(res);
        return bytes ? new TextDecoder().decode(bytes) : '';
      } catch {
        return '';
      }
    };
    const locs = (xml: string) =>
      [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]!);
    const root = await read(`${origin}/sitemap.xml`);
    if (!root) return [];
    if (!/<sitemapindex/i.test(root)) return locs(root).slice(0, limit);
    const children = locs(root)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 4);
    const nested = await Promise.all(children.map((c) => read(c)));
    return nested.flatMap(locs).slice(0, limit);

    function score(u: string) {
      return /page|post|blog|news|press|team|people/i.test(u) ? 1 : 0;
    }
  }

  private async viaFallback(
    url: string,
    signal: AbortSignal,
    reason: 'blocked' | 'error',
  ): Promise<FetchOutcome> {
    const fallback = this.options.fallback;
    if (!fallback) return { ok: false, url, reason };
    const page = await fallback.scrape(url, signal).catch(() => null);
    return page ? { ok: true, page } : { ok: false, url, reason };
  }

  private allowed(url: string, signal: AbortSignal): Promise<boolean> {
    let origin: string;
    try {
      origin = new URL(url).origin;
    } catch {
      return Promise.resolve(false);
    }
    let robots = this.robots.get(origin);
    if (!robots) {
      robots = this.loadRobots(origin, signal);
      this.robots.set(origin, robots);
    }
    return robots.then((r) => !r || r.isAllowed(url, this.options.userAgent) !== false);
  }

  private async loadRobots(origin: string, signal: AbortSignal): Promise<Robots> {
    try {
      const res = await this.fetchImpl(`${origin}/robots.txt`, {
        headers: { 'user-agent': this.options.userAgent },
        signal: AbortSignal.any([signal, AbortSignal.timeout(6_000)]),
      });
      if (!res.ok) return null;
      return robotsParser(`${origin}/robots.txt`, await res.text());
    } catch {
      return null;
    }
  }
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

async function readCapped(response: Response): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) return null;
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function pdfPage(url: string, bytes: Uint8Array): Promise<Page | null> {
  try {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? url);
    return { url, title: name, text: String(text).slice(0, 200_000), via: 'direct', kind: 'pdf' };
  } catch {
    return null;
  }
}
