import {
  SENIORITIES,
  TEAMS,
  type ResearchRequestInput,
  type Seniority,
  type Team,
} from '@dakiya/engine/types';
import type { Settings } from '@/features/settings/settings-store';

/** The part of a search that lives in the URL, so a search can be shared or reloaded. */
export type SearchQuery =
  | { mode: 'team'; company: string; team: Team; seniority: Seniority; region: string }
  | { mode: 'person'; person: string; company: string };

export function queryToParams(q: SearchQuery): URLSearchParams {
  const p = new URLSearchParams({ mode: q.mode });
  if (q.mode === 'team') {
    p.set('company', q.company);
    p.set('team', q.team);
    p.set('seniority', q.seniority);
    if (q.region) p.set('region', q.region);
  } else {
    p.set('person', q.person);
    if (q.company) p.set('company', q.company);
  }
  return p;
}

const pick = <T extends string>(list: readonly T[], v: string | null, fallback: T): T =>
  v && (list as readonly string[]).includes(v) ? (v as T) : fallback;

export function paramsToQuery(p: URLSearchParams): SearchQuery | null {
  const company = (p.get('company') ?? '').trim();
  if (p.get('mode') === 'person') {
    const person = (p.get('person') ?? '').trim();
    return person.length >= 2 ? { mode: 'person', person, company } : null;
  }
  if (company.length < 2) return null;
  return {
    mode: 'team',
    company,
    team: pick(TEAMS, p.get('team'), 'engineering'),
    seniority: pick(SENIORITIES, p.get('seniority'), 'leaders'),
    region: (p.get('region') ?? '').trim(),
  };
}

/** Add the person's own settings, which never go in the URL. */
export function toRequest(q: SearchQuery, settings: Settings): ResearchRequestInput {
  const shared = { goal: settings.goal, skipDomains: settings.skipDomains };
  return q.mode === 'team'
    ? { ...q, region: q.region || undefined, ...shared }
    : { mode: 'person', person: q.person, company: q.company || undefined, ...shared };
}
