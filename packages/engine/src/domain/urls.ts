/** Second-level suffixes where the registrable domain has three labels. */
const MULTI_PART_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'co.in',
  'net.in',
  'org.in',
  'firm.in',
  'gen.in',
  'ind.in',
  'co.jp',
  'com.au',
  'net.au',
  'org.au',
  'co.nz',
  'com.br',
  'com.sg',
  'com.mx',
  'co.za',
  'com.tr',
  'com.cn',
]);

/** Parse a URL, adding https:// when the user typed a bare domain. */
export function toUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

/** "www.blog.acme.co.uk" -> "acme.co.uk". */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.');
  if (labels.length <= 2) return labels.join('.');
  const lastTwo = labels.slice(-2).join('.');
  const take = MULTI_PART_SUFFIXES.has(lastTwo) ? 3 : 2;
  return labels.slice(-take).join('.');
}

/** True when the input looks like a domain or URL rather than a company name. */
export function looksLikeDomain(input: string): boolean {
  const value = input.trim();
  return !/\s/.test(value) && /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(value);
}

export function isLinkedInProfileUrl(input: string): boolean {
  const url = toUrl(input);
  return !!url && /(^|\.)linkedin\.com$/i.test(url.hostname) && /^\/in\/[^/]+/i.test(url.pathname);
}

export function isLinkedInCompanyUrl(input: string): boolean {
  const url = toUrl(input);
  return (
    !!url && /(^|\.)linkedin\.com$/i.test(url.hostname) && /^\/company\/[^/]+/i.test(url.pathname)
  );
}

/** Keep only the canonical part of a LinkedIn profile or company link. */
export function canonicalLinkedInUrl(input: string): string | null {
  const url = toUrl(input);
  if (!url || !/(^|\.)linkedin\.com$/i.test(url.hostname)) return null;
  const match = url.pathname.match(/^\/(in|company)\/([^/?#]+)/i);
  if (!match) return null;
  return `https://www.linkedin.com/${match[1]!.toLowerCase()}/${decodeURIComponent(match[2]!)}`;
}

/** A readable guess at a person's name from a LinkedIn slug like "ava-example-12ab". */
export function nameFromLinkedInSlug(input: string): string | null {
  const url = toUrl(input);
  const slug = url?.pathname.match(/^\/in\/([^/?#]+)/i)?.[1];
  if (!slug) return null;
  const words = decodeURIComponent(slug)
    .split('-')
    .filter((w) => /^[a-z]+$/i.test(w) && !/\d/.test(w));
  if (words.length < 2) return null;
  return words.map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/** Same page regardless of trailing slash, hash or tracking parameters. */
export function normalizePageUrl(input: string): string | null {
  const url = toUrl(input);
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|ref$|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  }
  url.hostname = url.hostname.toLowerCase();
  const out = url.toString();
  return out.endsWith('/') && url.pathname !== '/' ? out.slice(0, -1) : out;
}
