import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseModelJson } from '../../src/providers/gemini/json';
import { parseHtml } from '../../src/providers/html';
import { LurkApiClient, LurkApiError } from '../../src/providers/lurkapi';
import { MemoryCache } from '../../src/providers/memory-cache';
import { WebFetcher } from '../../src/providers/web-fetcher';

const signal = new AbortController().signal;

function fakeFetch(routes: Record<string, () => Response>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input.toString();
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) return new Response('missing', { status: 404 });
    const res = routes[key]!();
    Object.defineProperty(res, 'url', { value: url });
    return res;
  }) as typeof fetch;
}

const html = (body: string) =>
  new Response(`<html><head><title>Team</title></head><body>${body}</body></html>`, {
    headers: { 'content-type': 'text/html' },
  });

describe('parseModelJson', () => {
  const schema = z.object({ a: z.number() });
  it('reads fenced and wrapped JSON', () => {
    expect(parseModelJson('```json\n{"a":1}\n```', schema)).toEqual({ a: 1 });
    expect(parseModelJson('Here you go: {"a":2} hope it helps', schema)).toEqual({ a: 2 });
  });
  it('returns null for replies that do not fit', () => {
    expect(parseModelJson('{"a":"x"}', schema)).toBeNull();
    expect(parseModelJson(undefined, schema)).toBeNull();
  });
});

describe('parseHtml', () => {
  it('keeps text and mailto addresses and drops scripts', () => {
    const parsed = parseHtml(
      '<title>Press</title><script>var x=1</script><p>Media contact</p><a href="mailto:ava.example@acme.example">Ava Example</a><a href="/team">Team</a>',
      'https://acme.example/press',
    );
    expect(parsed.title).toBe('Press');
    expect(parsed.text).toContain('ava.example@acme.example');
    expect(parsed.text).not.toContain('var x');
    expect(parsed.links).toContainEqual({ href: 'https://acme.example/team', text: 'Team' });
  });
});

describe('WebFetcher', () => {
  const long = 'Our team builds payments. '.repeat(20);

  it('fetches an allowed page', async () => {
    const fetcher = new WebFetcher({
      userAgent: 'test',
      fetchImpl: fakeFetch({ 'https://acme.example/team': () => html(`<p>${long}</p>`) }),
    });
    const out = await fetcher.fetchPage('https://acme.example/team', signal);
    expect(out.ok && out.page.title).toBe('Team');
  });

  it('obeys robots.txt', async () => {
    const fetcher = new WebFetcher({
      userAgent: 'test',
      fetchImpl: fakeFetch({
        'https://acme.example/robots.txt': () => new Response('User-agent: *\nDisallow: /private'),
        'https://acme.example/private': () => html(long),
      }),
    });
    expect(await fetcher.fetchPage('https://acme.example/private', signal)).toMatchObject({
      ok: false,
      reason: 'robots',
    });
  });

  it('never fetches LinkedIn directly', async () => {
    const fetcher = new WebFetcher({ userAgent: 'test', fetchImpl: fakeFetch({}) });
    expect(await fetcher.fetchPage('https://www.linkedin.com/in/ava', signal)).toMatchObject({
      reason: 'unsupported',
    });
  });

  it('asks the fallback when a site blocks plain requests', async () => {
    const fallback = {
      creditsUsed: 0,
      profile: async () => null,
      company: async () => null,
      scrape: async (url: string) => ({
        url,
        title: 'Rendered',
        text: long,
        via: 'lurkapi' as const,
        kind: 'html' as const,
      }),
    };
    const fetcher = new WebFetcher({
      userAgent: 'test',
      fallback,
      fetchImpl: fakeFetch({
        'https://acme.example/team': () => new Response('no', { status: 403 }),
      }),
    });
    const out = await fetcher.fetchPage('https://acme.example/team', signal);
    expect(out.ok && out.page.via).toBe('lurkapi');
  });
});

describe('LurkApiClient', () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  it('maps a profile and counts credits', async () => {
    const client = new LurkApiClient({
      apiKey: 'k',
      maxCreditsPerPage: 5,
      fetchImpl: fakeFetch({
        'https://api.lurkapi.com/v1/linkedin/profile': () =>
          json({
            success: true,
            credits_charged: 1,
            name: 'Ava Example',
            headline: null,
            experience: [{ title: 'VP Engineering', company: 'Acme', endDate: null }],
          }),
      }),
    });
    const profile = await client.profile('https://www.linkedin.com/in/ava', signal);
    expect(profile?.experience[0]).toMatchObject({
      title: 'VP Engineering',
      company: 'Acme',
      endDate: null,
    });
    expect(client.creditsUsed).toBe(1);
  });

  it('treats private profiles as no answer', async () => {
    const client = new LurkApiClient({
      apiKey: 'k',
      maxCreditsPerPage: 5,
      fetchImpl: fakeFetch({
        'https://api.lurkapi.com': () =>
          json({ success: false, code: 'not_public', credits_charged: 1 }, 403),
      }),
    });
    expect(await client.profile('https://www.linkedin.com/in/x', signal)).toBeNull();
  });

  it('throws on a bad key', async () => {
    const client = new LurkApiClient({
      apiKey: 'bad',
      maxCreditsPerPage: 5,
      fetchImpl: fakeFetch({
        'https://api.lurkapi.com': () => json({ success: false, code: 'invalid_api_key' }, 401),
      }),
    });
    await expect(
      client.company('https://www.linkedin.com/company/acme', signal),
    ).rejects.toBeInstanceOf(LurkApiError);
  });
});

describe('MemoryCache', () => {
  it('expires entries and evicts the oldest', () => {
    let now = 0;
    const cache = new MemoryCache(2, () => now);
    cache.set('a', 1, 100);
    cache.set('b', 2, 100);
    cache.get('a');
    cache.set('c', 3, 100);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    now = 200;
    expect(cache.get('c')).toBeUndefined();
  });
});
