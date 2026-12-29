import type { Goal, Seniority, Team } from '../types';

/** Words that mark a job title as belonging to a team. */
const TEAM_WORDS: Record<Team, RegExp> = {
  engineering:
    /\b(engineer|engineering|developer|software|swe|sde|platform|infrastructure|infra|backend|frontend|full[\s-]?stack|devops|sre|reliability|mobile|ios|android|architect|cto|technical|technology|tech lead)\b/i,
  product: /\b(product|pm|cpo|program manager|roadmap)\b/i,
  design: /\b(design|designer|ux|ui|user experience|brand|creative|visual|research(er)? ?ux)\b/i,
  data: /\b(data|analytics|analyst|machine learning|ml|ai|scientist|science|bi|insights)\b/i,
  sales:
    /\b(sales|account executive|ae|business development|bdr|sdr|revenue|partnerships|cro|commercial|account manager)\b/i,
  marketing:
    /\b(marketing|growth|brand|content|communications|comms|cmo|demand|seo|community|pr)\b/i,
  recruiting:
    /\b(recruit(er|ing|ment)?|talent|people partner|hiring|hr|human resources|people operations|chro)\b/i,
};

/** 5 = C-level/founder … 0 = intern. */
export function seniorityLevel(title: string | undefined): number {
  const t = (title ?? '').toLowerCase();
  if (!t) return 1;
  if (/\b(chief|founder|co-founder|ceo|cto|cpo|cmo|cro|cfo|coo|president)\b/.test(t)) return 5;
  if (/\b(vp|vice president|head of|svp|evp|general manager)\b/.test(t)) return 4;
  if (/\b(director|principal)\b/.test(t)) return 3.5;
  if (/\b(manager|lead|staff|architect)\b/.test(t)) return 3;
  if (/\b(senior|sr\.?)\b/.test(t)) return 2;
  if (/\b(intern|trainee|apprentice|student)\b/.test(t)) return 0;
  return 1.5;
}

export function matchesTeam(title: string | undefined, team: Team): boolean {
  return !!title && TEAM_WORDS[team].test(title);
}

/** True for titles that decide on hiring in the person's team. */
export function isHiringManager(title: string | undefined): boolean {
  return /\b(manager|head of|director|lead|vp|vice president|cto|founder)\b/i.test(title ?? '');
}

export function isRecruiter(title: string | undefined): boolean {
  return TEAM_WORDS.recruiting.test(title ?? '');
}

/** How well a title fits what the searcher asked for, 0–1. */
export function seniorityFit(level: number, wanted: Seniority): number {
  if (wanted === 'any') return 0.6;
  if (wanted === 'leaders') return Math.min(1, level / 5);
  // senior staff: peak at senior and staff individual contributors
  return Math.max(0, 1 - Math.abs(level - 2.5) / 2.5);
}

/** Bonus for the searcher's reason for writing. */
export function goalBonus(title: string | undefined, goal: Goal): number {
  switch (goal) {
    case 'job':
      return isRecruiter(title) ? 0.25 : isHiringManager(title) ? 0.2 : 0;
    case 'hiring':
      return seniorityLevel(title) <= 3 ? 0.1 : 0;
    case 'selling':
      return seniorityLevel(title) >= 3.5 ? 0.2 : 0;
    default:
      return 0;
  }
}
