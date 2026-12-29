import { belongsToDomain, extractEmails, isRoleAddress } from '../../domain/emails';
import { ownerNear } from '../../domain/owners';
import { registrableDomain, toUrl } from '../../domain/urls';
import { snippetAround } from '../../providers/html';
import type { FoundAddress, Page } from '../../types';
import type { Step } from '../context';

/** Step 4: pull every work address off the pages and work out whose each one is. */
export const pullStep: Step = {
  id: 'pull',
  async run(ctx) {
    const { pages } = ctx.state;
    const company = ctx.state.company;

    const switched = otherMailDomain(pages, company.mailDomain!, company.website);
    if (switched) {
      ctx.warn(`Staff addresses use ${switched}, not ${company.mailDomain}.`);
      company.mailDomain = switched;
    }

    const byEmail = new Map<string, FoundAddress>();
    for (const page of pages) {
      for (const m of extractEmails(page.text)) {
        if (!belongsToDomain(m.domain, company.mailDomain!) || byEmail.has(m.email)) continue;
        const shared = isRoleAddress(m.local);
        byEmail.set(m.email, {
          email: m.email,
          kind: shared ? 'shared' : 'personal',
          name: shared ? null : ownerNear(page.text, m.index, m.local),
          sourceUrl: page.url,
          sourceTitle: page.title,
          snippet: snippetAround(page.text, m.index),
        });
      }
    }

    const addresses = [...byEmail.values()].sort((a, b) => rank(a) - rank(b));
    ctx.state.addresses = addresses;
    for (const source of ctx.state.sources) {
      source.emails = addresses.filter(
        (a) => a.kind === 'personal' && a.sourceUrl === source.url,
      ).length;
    }

    for (const a of addresses.slice(0, 5)) {
      ctx.line('pull', {
        value: a.email,
        tag: a.kind === 'shared' ? 'shared' : sourceKind(a.sourceUrl, a.sourceTitle),
        tone: a.kind === 'shared' ? 'strike' : 'mark',
      });
    }
    const personal = addresses.filter((a) => a.kind === 'personal').length;
    if (addresses.length === 0)
      ctx.line('pull', { value: 'no work addresses published', tone: 'dim' });
    return {
      status: 'done',
      summary: `${personal} personal, ${addresses.length - personal} shared`,
    };
  },
};

/** Personal addresses with a known owner first, shared inboxes last. */
function rank(a: FoundAddress): number {
  return a.kind === 'shared' ? 2 : a.name ? 0 : 1;
}

/**
 * Some companies' websites and mail live on different domains (acme.io vs acme.com).
 * If the site itself shows several personal addresses on one other domain, use that.
 */
function otherMailDomain(pages: Page[], mailDomain: string, website: string | null): string | null {
  const siteHost = website ? registrableDomain(toUrl(website)?.hostname ?? '') : mailDomain;
  const counts = new Map<string, number>();
  let own = 0;
  for (const page of pages) {
    const host = registrableDomain(toUrl(page.url)?.hostname ?? '');
    if (host !== siteHost) continue;
    for (const m of extractEmails(page.text)) {
      if (isRoleAddress(m.local)) continue;
      const d = registrableDomain(m.domain);
      if (d === mailDomain) own++;
      else counts.set(d, (counts.get(d) ?? 0) + 1);
    }
  }
  if (own > 0) return null;
  const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 2 && best[0].split('.')[0] === mailDomain.split('.')[0]
    ? best[0]
    : null;
}

function sourceKind(url: string, title: string): string {
  const s = `${url} ${title}`.toLowerCase();
  if (/\.pdf|paper|arxiv|journal/.test(s)) return 'paper';
  if (/slide|talk|conference|speaker|summit/.test(s)) return 'slides';
  if (/press|news|media/.test(s)) return 'press';
  if (/blog|post|article/.test(s)) return 'blog';
  if (/github|gitlab/.test(s)) return 'code';
  if (/team|people|about|leadership/.test(s)) return 'team';
  return 'page';
}
