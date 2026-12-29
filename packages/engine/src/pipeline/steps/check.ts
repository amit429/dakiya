import pLimit from 'p-limit';
import { initials, nameKey } from '../../domain/names';
import { sameCompany } from '../../domain/owners';
import { scoreCandidate } from '../../domain/scoring';
import type { LinkedInProfile } from '../../providers/types';
import type { Candidate, Company, Employment } from '../../types';
import type { Step } from '../context';
import { cachedProfile } from './discover';

/** Step 7: check public profiles to drop people who have moved on. */
export const checkStep: Step = {
  id: 'check',
  async run(ctx) {
    const { lurk, config } = ctx.deps;
    const { candidates, company } = ctx.state;
    if (!lurk) {
      ctx.line('check', { value: 'profile checks are off', tone: 'dim' });
      ctx.warn('Without a LurkAPI key, nobody is checked against their profile.');
      return { status: 'skipped', summary: 'no LurkAPI key' };
    }

    const team = ctx.teamRequest;
    const withProfile = candidates
      .filter((c) => c.linkedinUrl)
      .sort((a, b) =>
        team
          ? scoreCandidate(b, { ...team, published: false }) -
            scoreCandidate(a, { ...team, published: false })
          : 0,
      )
      .slice(0, config.lurk.maxProfiles);

    if (withProfile.length === 0) {
      ctx.line('check', { value: 'no profile links to check', tone: 'dim' });
      return { status: 'done', summary: 'nothing to check' };
    }

    const limit = pLimit(3);
    let shown = 0;
    await Promise.all(
      withProfile.map((c) =>
        limit(async () => {
          const profile = await ctx.attempt(
            'Profile check',
            () => cachedProfile(ctx, c.linkedinUrl!),
            null,
          );
          applyProfile(c, profile, company);
          if (shown < 5) {
            shown++;
            ctx.line('check', {
              initials: initials(c.name),
              value: c.name,
              tag:
                c.employment === 'confirmed'
                  ? 'still there'
                  : c.employment === 'moved'
                    ? 'moved on'
                    : 'unclear',
              tone:
                c.employment === 'confirmed' ? 'ok' : c.employment === 'moved' ? 'strike' : 'dim',
            });
          }
        }),
      ),
    );

    const moved = candidates.filter((c) => c.employment === 'moved').length;
    const stayed = candidates.filter((c) => c.employment === 'confirmed').length;
    ctx.state.movedOn = moved;
    return { status: 'done', summary: `${stayed} stay, ${moved} moved on` };
  },
};

/** Update a candidate from their profile: current employer, title and location. */
export function applyProfile(
  c: Candidate,
  profile: LinkedInProfile | null,
  company: Company,
): void {
  c.employment = employmentFrom(profile, company);
  if (!profile) return;
  if (profile.name && nameKey(profile.name) !== nameKey(c.name)) {
    // The link pointed at someone else; don't trust it.
    c.employment = 'unknown';
    c.linkedinUrl = null;
    return;
  }
  const current = profile.experience.find(
    (e) => isCurrent(e.endDate) && sameCompany(e.company, e.companyUrl, company),
  );
  if (current?.title) c.title = current.title;
  c.location ??= profile.location;
}

export function employmentFrom(profile: LinkedInProfile | null, company: Company): Employment {
  if (!profile) return 'unknown';
  const current = profile.experience.filter((e) => isCurrent(e.endDate));
  if (current.some((e) => sameCompany(e.company, e.companyUrl, company))) return 'confirmed';
  if (current.length > 0) return 'moved';
  return 'unknown';
}

function isCurrent(endDate: string | null): boolean {
  return !endDate || /present|current|now/i.test(endDate);
}
