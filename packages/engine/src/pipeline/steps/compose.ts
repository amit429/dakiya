import { confidenceFor } from '../../domain/confidence';
import { parseName } from '../../domain/names';
import { patternOrder, renderEmail } from '../../domain/patterns';
import { matchesTeam, seniorityLevel } from '../../domain/roles';
import { toUrl } from '../../domain/urls';
import { CONFIDENCE_LABELS, type RankedPerson } from '../../types';
import type { RunContext, Step } from '../context';
import { publishedFor } from './rank';

/** Step 9: write each person's most probable address, two backups and the reasons. */
export const composeStep: Step = {
  id: 'compose',
  async run(ctx) {
    const { ranked, learned, company, addresses } = ctx.state;
    const order = patternOrder(learned);

    for (const person of ranked) {
      const parts = parseName(person.name);
      const published = publishedFor(person, addresses);
      const renders = parts
        ? order
            .map((id) => renderEmail(id, parts, company.mailDomain!))
            .filter((e): e is string => !!e)
        : [];
      const primary = published?.email ?? renders[0] ?? null;
      const alternates = renders.filter((e) => e !== primary).slice(0, 2);
      const confidence = confidenceFor({
        published: !!published,
        strength: learned.strength,
        employment: person.employment,
      });

      person.email = { primary, alternates, confidence, label: CONFIDENCE_LABELS[confidence] };
      person.why = {
        email: emailReason(ctx, person, published?.sourceTitle),
        person: personReason(ctx, person),
      };
      if (published && !person.sourceUrls.includes(published.sourceUrl))
        person.sourceUrls.push(published.sourceUrl);
    }

    for (const p of ranked.slice(0, 5)) {
      ctx.line('compose', {
        key: String(p.rank).padStart(2, '0'),
        value: p.email.primary ?? 'no address',
        confidence: p.email.confidence,
      });
    }
    const ready = ranked.filter((p) => p.email.primary).length;
    return { status: 'done', summary: `${ready} ready` };
  },
};

function emailReason(ctx: RunContext, p: RankedPerson, sourceTitle: string | undefined): string {
  const { learned, company, hintAgrees } = ctx.state;
  const job =
    p.employment === 'confirmed'
      ? ' Their public profile lists them there now.'
      : p.employment === 'moved'
        ? ' Their profile suggests they have moved on.'
        : " We couldn't confirm they still work there.";
  if (p.email.confidence === 4)
    return `This exact address is published on "${sourceTitle ?? 'a public page'}".${job}`;
  const best = learned.best;
  if (!best)
    return `${company.name} hasn't published any staff addresses, so this is the most common format.${job}`;
  const votes = best.votes;
  const evidence = votes
    ? `Matches the format used by ${votes} of ${learned.evidenceCount} published ${company.name} addresses`
    : `Format pages online say ${company.name} uses ${best.id}`;
  const agree = votes && hintAgrees ? ', and format pages online agree' : '';
  return `${evidence}${agree}.${job}`;
}

function personReason(ctx: RunContext, p: RankedPerson): string {
  const team = ctx.teamRequest?.team;
  const role = p.title ? `${p.title}.` : 'Role not stated.';
  const fit = team && matchesTeam(p.title ?? undefined, team) ? ` Works in ${team}.` : '';
  const level =
    seniorityLevel(p.title ?? undefined) >= 3.5 ? ' Senior enough to decide or introduce you.' : '';
  const hosts = [
    ...new Set(p.sourceUrls.map((u) => toUrl(u)?.hostname.replace(/^www\./, '')).filter(Boolean)),
  ];
  const where = hosts.length ? ` Found on ${hosts.slice(0, 2).join(' and ')}.` : '';
  return `${role}${fit}${level}${where}`.trim();
}
