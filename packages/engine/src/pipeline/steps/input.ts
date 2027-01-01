import { isLinkedInProfileUrl, looksLikeDomain, registrableDomain, toUrl } from '../../domain/urls';
import { StepError, type Step } from '../context';

const SENIORITY_LABEL = {
  leaders: 'leaders first',
  senior: 'senior staff first',
  any: 'any level',
} as const;

/** Step 1: show what was asked and refuse companies that opted out. */
export const inputStep: Step = {
  id: 'input',
  critical: true,
  async run(ctx) {
    const r = ctx.request;
    if (r.mode === 'team') {
      ctx.line('input', { key: 'company', value: r.company });
      ctx.line('input', { key: 'team', value: r.team });
      ctx.line('input', { key: 'seniority', value: SENIORITY_LABEL[r.seniority] });
      ctx.line('input', { key: 'region', value: r.region || 'anywhere' });
    } else {
      ctx.line('input', { key: 'person', value: r.person });
      const unnamed = isLinkedInProfileUrl(r.person) ? 'from their profile' : 'to look up';
      ctx.line('input', { key: 'company', value: r.company || unnamed });
    }

    const typed = r.company && looksLikeDomain(r.company) ? toUrl(r.company)?.hostname : null;
    if (typed)
      assertAllowed(registrableDomain(typed), ctx.deps.config.blockedDomains, r.skipDomains);
    return { status: 'done', summary: 'request accepted' };
  },
};

/** Throw when a domain is on the opt-out list or the user's own skip list. */
export function assertAllowed(domain: string, blocked: string[], skipped: string[]): void {
  const hit = (list: string[]) => list.some((d) => domain === d || domain.endsWith(`.${d}`));
  if (hit(blocked)) throw new StepError('blocked', 'This company has asked not to be searched.');
  if (hit(skipped))
    throw new StepError('skipped', 'This company is on your skip list in Settings.');
}
