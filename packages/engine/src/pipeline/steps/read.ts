import pLimit from 'p-limit';
import { belongsToDomain, extractEmails } from '../../domain/emails';
import { normalizePageUrl, registrableDomain, toUrl } from '../../domain/urls';
import type { Page, Source } from '../../types';
import type { RunContext, Step } from '../context';

const KEYWORDS =
  /\b(team|people|about|leadership|management|founders|press|news|media|newsroom|blog|engineering|contact|careers|company|authors?|speakers?|staff|board|investors?|events?)\b/i;
const SKIP =
  /\.(jpg|jpeg|png|gif|svg|webp|zip|mp4|mp3|css|js)(\?|$)|\/(tag|category|page)\/\d*|\/(login|signin|cart|checkout)/i;

interface CachedResearch {
  sources: Source[];
  pages: Page[];
  peoplePages: Page[];
  pagesBlocked: number;
  savedAt: number;
}

/** Step 3: read the company's own pages and pages elsewhere that mention its people. */
export const readStep: Step = {
  id: 'read',
  async run(ctx) {
    const { company } = ctx.state;
    const team = ctx.teamRequest?.team ?? null;
    const key = `research:${company.mailDomain}:${team ?? 'person'}`;

    const saved = ctx.deps.cache.get<CachedResearch>(key);
    if (saved) {
      Object.assign(ctx.state, {
        sources: saved.sources,
        pages: saved.pages,
        peoplePages: saved.peoplePages,
        pagesBlocked: saved.pagesBlocked,
      });
      ctx.state.usedSavedResearch = true;
      const minutes = Math.max(1, Math.round((Date.now() - saved.savedAt) / 60_000));
      ctx.line('read', { value: `using research from ${minutes} min ago`, tone: 'dim' });
      ctx.line('read', { key: 'pages', value: String(saved.pages.length) });
      return { status: 'done', summary: `${saved.pages.length} read, saved` };
    }

    const queue = await planPages(ctx);
    const limit = pLimit(5);
    let shown = 0;
    let blocked = 0;
    const pages: Page[] = [];

    await Promise.all(
      queue.map((url) =>
        limit(async () => {
          if (ctx.signal.aborted) return;
          const outcome = await ctx.deps.fetcher.fetchPage(url, ctx.signal);
          if (!outcome.ok) {
            if (outcome.reason === 'blocked' || outcome.reason === 'robots') blocked++;
            return;
          }
          pages.push(outcome.page);
          if (shown < 4) {
            shown++;
            const hasEmail = extractEmails(outcome.page.text).some((e) =>
              belongsToDomain(e.domain, company.mailDomain!),
            );
            ctx.line('read', {
              value: shortPath(outcome.page.url, company.mailDomain!),
              tag: hasEmail ? 'email' : outcome.page.via === 'lurkapi' ? 'unblocked' : 'read',
              tone: hasEmail ? 'hit' : undefined,
            });
          }
        }),
      ),
    );

    const unique = dedupePages(pages);
    if (unique.length > shown)
      ctx.line('read', { value: `+ ${unique.length - shown} more pages`, tone: 'dim' });

    ctx.state.pages = unique;
    ctx.state.pagesBlocked = blocked;
    ctx.state.sources = unique.map((p) => ({ url: p.url, title: p.title, via: p.via, emails: 0 }));
    ctx.state.peoplePages = pickPeoplePages(unique);
    ctx.deps.cache.set<CachedResearch>(
      key,
      {
        sources: ctx.state.sources,
        pages: unique.map((p) => ({ ...p, text: p.text.slice(0, 60_000) })),
        peoplePages: ctx.state.peoplePages,
        pagesBlocked: blocked,
        savedAt: Date.now(),
      },
      12 * 60 * 60 * 1000,
    );

    if (unique.length === 0) ctx.warn("Couldn't read any of the company's pages.");
    return { status: 'done', summary: `${unique.length} read, ${blocked} blocked` };
  },
};

/** Decide which pages to read: leads from search first, then the site's own people and press pages. */
async function planPages(ctx: RunContext): Promise<string[]> {
  const { company } = ctx.state;
  const { fetcher, model, config } = ctx.deps;
  const site = company.website!;
  const domain = company.mailDomain!;
  const onSite = (u: string) => {
    const host = toUrl(u)?.hostname;
    return !!host && registrableDomain(host) === domain;
  };

  const [home, sitemap, leads] = await Promise.all([
    fetcher.fetchLinks(site, ctx.signal),
    fetcher.sitemapUrls(site, ctx.signal),
    model
      ? ctx.attempt(
          'Page search',
          () => model.findPages(company.name, domain, ctx.teamRequest?.team ?? null, ctx.signal),
          [],
        )
      : Promise.resolve([]),
  ]);

  const linkUrls = home.links
    .filter((l) => onSite(l.href) && (KEYWORDS.test(l.href) || KEYWORDS.test(l.text)))
    .map((l) => l.href);
  const sitemapUrls = sitemap
    .filter((u) => onSite(u) && KEYWORDS.test(new URL(u).pathname))
    .slice(0, 20);

  const ordered = [site, ...leads.map((l) => l.url), ...linkUrls, ...sitemapUrls];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of ordered) {
    const url = normalizePageUrl(raw);
    if (!url || seen.has(url) || SKIP.test(url) || /linkedin\.com/i.test(url)) continue;
    seen.add(url);
    out.push(url);
    if (out.length >= config.research.maxPages) break;
  }
  return out;
}

function dedupePages(pages: Page[]): Page[] {
  const seen = new Set<string>();
  return pages.filter((p) => {
    const key = normalizePageUrl(p.url) ?? p.url;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The pages most likely to name staff, shortened for the model. */
function pickPeoplePages(pages: Page[]): Page[] {
  const score = (p: Page) =>
    (/(team|people|leadership|about|speakers|authors?|staff|management)/i.test(
      p.url + ' ' + p.title,
    )
      ? 2
      : 0) + (/(blog|press|news|engineering)/i.test(p.url) ? 1 : 0);
  return [...pages]
    .sort((a, b) => score(b) - score(a))
    .slice(0, 8)
    .map((p) => ({ ...p, text: p.text.slice(0, 5000) }));
}

function shortPath(url: string, domain: string): string {
  const u = toUrl(url);
  if (!u) return url;
  const onSite = registrableDomain(u.hostname) === domain;
  const path = u.pathname === '/' ? '/' : u.pathname.replace(/\/$/, '');
  return onSite ? path : `${u.hostname.replace(/^www\./, '')}${path === '/' ? '' : path}`;
}
