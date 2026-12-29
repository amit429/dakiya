import type { Candidate, Goal, Seniority, Team } from '../types';
import { goalBonus, matchesTeam, seniorityFit, seniorityLevel } from './roles';

export interface ScoreInput {
  team: Team;
  seniority: Seniority;
  goal: Goal;
  region?: string;
  /** True when the person's exact address is published somewhere. */
  published: boolean;
}

/**
 * How worth writing to someone is, 0–1.
 * Weighted towards being on the right team, then the right level,
 * then how solid the evidence is.
 */
export function scoreCandidate(person: Candidate, input: ScoreInput): number {
  const teamFit = matchesTeam(person.title ?? undefined, input.team)
    ? 1
    : person.title
      ? 0.1
      : 0.35;
  const level = seniorityFit(seniorityLevel(person.title ?? undefined), input.seniority);
  const employment =
    person.employment === 'confirmed' ? 1 : person.employment === 'unknown' ? 0.4 : 0;
  const evidence = Math.min(1, person.sourceUrls.length / 2);
  const region =
    input.region &&
    person.location &&
    person.location.toLowerCase().includes(input.region.toLowerCase())
      ? 0.05
      : 0;

  const score =
    0.45 * teamFit +
    0.25 * level +
    0.12 * employment +
    0.1 * (input.published ? 1 : 0) +
    0.05 * evidence +
    region +
    goalBonus(person.title ?? undefined, input.goal);
  return Math.max(0, Math.min(1, score));
}
