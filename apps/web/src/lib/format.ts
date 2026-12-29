import type { ResearchRequest, Team } from '@dakiya/engine/types';

export const TEAM_PEOPLE: Record<Team, string> = {
  engineering: 'engineers',
  product: 'product people',
  design: 'designers',
  data: 'data people',
  sales: 'sales people',
  marketing: 'marketers',
  recruiting: 'recruiters',
};

export const SENIORITY_LABELS = {
  leaders: 'leaders first',
  senior: 'senior staff first',
  any: 'any level',
} as const;

export const GOAL_OPTIONS = [
  { id: 'job', name: 'Finding a job', note: 'Hiring managers and recruiters come first.' },
  { id: 'hiring', name: 'Hiring', note: 'People whose skills match the role come first.' },
  { id: 'selling', name: 'Selling', note: 'People who can approve a purchase come first.' },
  { id: 'other', name: 'Something else', note: 'The most senior people on the team come first.' },
] as const;

export const REGION_OPTIONS = [
  { value: '', label: 'anywhere' },
  { value: 'India', label: 'in India' },
  { value: 'Europe', label: 'in Europe' },
  { value: 'United States', label: 'in the US' },
  { value: 'United Kingdom', label: 'in the UK' },
] as const;

export function describeRequest(request: ResearchRequest, company: string, found: number): string {
  if (request.mode === 'person') return found ? `${request.person} at ${company}` : request.person;
  const who = TEAM_PEOPLE[request.team];
  return found ? `Top ${found} ${who} at ${company}` : `${cap(who)} at ${company}`;
}

export function subjectOf(request: {
  mode: 'team' | 'person';
  company?: string;
  team?: string;
  person?: string;
}) {
  return request.mode === 'person'
    ? [request.person, request.company].filter(Boolean).join(' / ')
    : `${request.company} / ${request.team}`;
}

export function relativeDay(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = Math.floor(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) /
      86_400_000,
  );
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en', { weekday: 'long' });
  return d.toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
