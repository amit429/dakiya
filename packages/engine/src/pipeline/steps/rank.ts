import { matchPatterns } from '../../domain/patterns';
import { nameKey, parseName } from '../../domain/names';
import { scoreCandidate } from '../../domain/scoring';
import type { Candidate, FoundAddress, RankedPerson } from '../../types';
import type { Step } from '../context';

/** Step 8: rank who is worth writing to and keep the best ten. */
export const rankStep: Step = {
  id: 'rank',
  async run(ctx) {
    const { candidates, addresses } = ctx.state;

    if (ctx.request.mode === 'person') {
      ctx.state.ranked = candidates.map((c) => draft(c, 1, 1));
      ctx.line('rank', { value: 'one person, nothing to rank', tone: 'dim' });
      return { status: 'skipped', summary: 'one person' };
    }

    const r = ctx.request;
    const eligible = candidates.filter((c) => c.employment !== 'moved');
    const scored = eligible
      .map((c) => ({
        c,
        score: scoreCandidate(c, { ...r, published: !!publishedFor(c, addresses) }),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, r.limit);

    ctx.state.ranked = scored.map(({ c, score }, i) => draft(c, i + 1, score));
    for (const p of ctx.state.ranked.slice(0, 5)) {
      const points = Math.round(p.score * 100);
      ctx.line('rank', {
        key: String(p.rank).padStart(2, '0'),
        value: p.name,
        tag: String(points),
        bar: points,
      });
    }
    if (scored.length === 0) ctx.line('rank', { value: 'nobody to rank', tone: 'dim' });
    return { status: 'done', summary: `top ${scored.length} of ${eligible.length}` };
  },
};

/** A ranked person before their email is written. */
function draft(c: Candidate, rank: number, score: number): RankedPerson {
  return {
    ...c,
    rank,
    score,
    email: { primary: null, alternates: [], confidence: 1, label: 'Guess' },
    why: { email: '', person: '' },
  };
}

/** The published address that belongs to this person, if any. */
export function publishedFor(
  person: Candidate,
  addresses: FoundAddress[],
): FoundAddress | undefined {
  const parts = parseName(person.name);
  const key = nameKey(person.name);
  return addresses.find(
    (a) =>
      a.kind === 'personal' &&
      ((a.name && nameKey(a.name) === key) ||
        (!!parts?.last &&
          matchPatterns(a.email.split('@')[0]!, parts).some(
            (id) => id !== 'first' && id !== 'last',
          ))),
  );
}
