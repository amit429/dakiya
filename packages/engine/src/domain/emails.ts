/** Shared inboxes that never belong to one person. */
const ROLE_LOCALS = new Set([
  'admin',
  'billing',
  'business',
  'careers',
  'contact',
  'dev',
  'devrel',
  'enquiries',
  'events',
  'feedback',
  'finance',
  'hello',
  'help',
  'hi',
  'hr',
  'info',
  'investors',
  'ir',
  'jobs',
  'legal',
  'mail',
  'marketing',
  'media',
  'news',
  'newsletter',
  'no-reply',
  'noreply',
  'office',
  'partners',
  'partnerships',
  'people',
  'pr',
  'press',
  'privacy',
  'recruiting',
  'recruitment',
  'sales',
  'security',
  'support',
  'talent',
  'team',
  'webmaster',
  'abuse',
  'accounts',
  'orders',
  'hiring',
]);

const PLACEHOLDER_DOMAINS = new Set(['example.com', 'domain.com', 'email.com', 'yourcompany.com']);

const EMAIL_RE = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi;

export interface EmailMatch {
  email: string;
  local: string;
  domain: string;
  /** Character offset of the match in the text it was found in. */
  index: number;
}

/** Undo common anti-scraping spellings such as "name [at] acme [dot] com". */
export function deobfuscate(text: string): string {
  return text
    .replace(/\s*(?:\[|\(|\{)\s*at\s*(?:\]|\)|\})\s*/gi, '@')
    .replace(/\s*(?:\[|\(|\{)\s*dot\s*(?:\]|\)|\})\s*/gi, '.')
    .replace(/\s+at\s+(?=[a-z0-9-]+\s+dot\s+)/gi, '@')
    .replace(/(@[a-z0-9-]+)\s+dot\s+(?=[a-z]{2,})/gi, '$1.');
}

/** Find every email address in a block of text, with its position. */
export function extractEmails(text: string): EmailMatch[] {
  const source = deobfuscate(text);
  const seen = new Set<string>();
  const out: EmailMatch[] = [];
  for (const match of source.matchAll(EMAIL_RE)) {
    const email = match[0].toLowerCase().replace(/\.+$/, '');
    if (seen.has(email)) continue;
    const at = email.lastIndexOf('@');
    const local = email.slice(0, at);
    const domain = email.slice(at + 1);
    if (/\.(png|jpe?g|gif|svg|webp|css|js)$/.test(domain)) continue;
    if (PLACEHOLDER_DOMAINS.has(domain)) continue;
    seen.add(email);
    out.push({ email, local, domain, index: match.index ?? 0 });
  }
  return out;
}

/** True for shared inboxes like info@ or press@. */
export function isRoleAddress(local: string): boolean {
  const base = local.toLowerCase().split('+')[0]!;
  return ROLE_LOCALS.has(base) || ROLE_LOCALS.has(base.replace(/[._-]?\d+$/, ''));
}

/** True when an address's domain is the company's mail domain or one of its subdomains. */
export function belongsToDomain(domain: string, mailDomain: string): boolean {
  const d = domain.toLowerCase();
  const m = mailDomain.toLowerCase();
  return d === m || d.endsWith(`.${m}`);
}
