import { initials, nameKey, parseName } from '../../domain/names';
import { canonicalLinkedInUrl } from '../../domain/urls';
import type { PersonLead } from '../../providers/types';
import type { Candidate } from '../../types';
import type { RunContext, Step } from '../context';

const MAX_CANDIDATES = 40;

/** Step 6: find the people on the team, from search, the pages we read and published addresses. */
export const teamStep: Step = {
  id: 'team',
  async run(ctx) {
    if (ctx.request.mode === 'person') return findOne(ctx);

    const r = ctx.request;
    const { company, peoplePages, addresses } = ctx.state;
    const { model } = ctx.deps;

    const [searched, read] = model
      ? await Promise.all([
          ctx.attempt(
            'People search',
            () =>
              model.findPeople(
                {
                  company: company.name,
                  domain: company.mailDomain,
                  team: r.team,
                  seniority: r.seniority,
                  region: r.region,
                },
                ctx.signal,
              ),
            [],
          ),
          ctx.attempt(
            'Reading names',
            () => model.readPeople(company.name, r.team, peoplePages, ctx.signal),
            [],
          ),
        ])
      : [[], []];
    if (!model) ctx.warn('Without a Gemini key, people come only from published addresses.');

    const merged = new Map<string, Candidate>();
    const add = (lead: PersonLead, origin: Candidate['origin']) => {
      const parts = parseName(lead.name);
      if (!parts?.last) return;
      const key = nameKey(lead.name);
      const existing = merged.get(key);
      const linkedinUrl = lead.linkedinUrl ? canonicalLinkedInUrl(lead.linkedinUrl) : null;
      if (!existing) {
        merged.set(key, {
          name: lead.name.trim(),
          title: lead.title,
          linkedinUrl,
          location: lead.location,
          sourceUrls: lead.sourceUrl ? [lead.sourceUrl] : [],
          origin,
          employment: 'unknown',
        });
        return;
      }
      existing.title ??= lead.title;
      existing.linkedinUrl ??= linkedinUrl;
      existing.location ??= lead.location;
      if (lead.sourceUrl && !existing.sourceUrls.includes(lead.sourceUrl))
        existing.sourceUrls.push(lead.sourceUrl);
    };

    searched.forEach((p) => add(p, 'search'));
    read.forEach((p) => add(p, 'pages'));
    for (const a of addresses) {
      if (a.name)
        add(
          { name: a.name, title: null, linkedinUrl: null, location: null, sourceUrl: a.sourceUrl },
          'address',
        );
    }

    const candidates = [...merged.values()].slice(0, MAX_CANDIDATES);
    ctx.state.candidates = candidates;
    for (const c of candidates.slice(0, 4)) {
      ctx.line('team', { initials: initials(c.name), value: c.name, tag: shortTitle(c.title) });
    }
    if (candidates.length > 4)
      ctx.line('team', { value: `+ ${candidates.length - 4} more people`, tone: 'dim' });
    if (candidates.length === 0) ctx.line('team', { value: 'no names found', tone: 'dim' });
    return { status: 'done', summary: `${candidates.length} candidates` };
  },
};

async function findOne(ctx: RunContext) {
  const target = ctx.state.target!;
  const { model } = ctx.deps;
  if (model && (!target.title || !target.linkedinUrl)) {
    const found = await ctx.attempt(
      'Person search',
      () => model.findPerson(target.name, ctx.state.company.name, ctx.signal),
      null,
    );
    if (found && nameKey(found.name) === nameKey(target.name)) {
      target.title ??= found.title;
      target.linkedinUrl ??= found.linkedinUrl ? canonicalLinkedInUrl(found.linkedinUrl) : null;
      target.location ??= found.location;
    }
  }
  ctx.state.candidates = [
    {
      name: target.name,
      title: target.title,
      linkedinUrl: target.linkedinUrl,
      location: target.location,
      sourceUrls: [],
      origin: 'input',
      employment: 'unknown',
    },
  ];
  ctx.line('team', {
    initials: initials(target.name),
    value: target.name,
    tag: shortTitle(target.title),
  });
  return { status: 'done' as const, summary: target.title ? 'role found' : 'role unknown' };
}

/** "Engineering manager, Payments" -> "Engineering manager". */
function shortTitle(title: string | null): string {
  if (!title) return '';
  const first = title.split(/[,|@(–-]/)[0]!.trim();
  return first.length > 22 ? `${first.slice(0, 21)}…` : first;
}
