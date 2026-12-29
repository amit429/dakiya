import { parseName, type NameParts } from './names';

/** Every email format the engine knows how to learn and render. */
export const PATTERN_IDS = [
  'first.last',
  'firstlast',
  'first',
  'flast',
  'f.last',
  'first_last',
  'first-last',
  'firstl',
  'first.l',
  'last.first',
  'lastf',
  'last',
] as const;

export type PatternId = (typeof PATTERN_IDS)[number];

/** The order we fall back to when a company has published nothing. */
export const COMMON_PATTERN_ORDER: PatternId[] = ['first.last', 'first', 'flast', 'firstlast'];

/** Build the local part of an address for a name, or null if the format needs a missing part. */
export function renderPattern(id: PatternId, name: NameParts): string | null {
  const { first, last } = name;
  const f = first[0] ?? '';
  const l = last[0] ?? '';
  const needsLast = id !== 'first';
  if (needsLast && !last) return null;
  switch (id) {
    case 'first.last':
      return `${first}.${last}`;
    case 'firstlast':
      return `${first}${last}`;
    case 'first':
      return first;
    case 'flast':
      return `${f}${last}`;
    case 'f.last':
      return `${f}.${last}`;
    case 'first_last':
      return `${first}_${last}`;
    case 'first-last':
      return `${first}-${last}`;
    case 'firstl':
      return `${first}${l}`;
    case 'first.l':
      return `${first}.${l}`;
    case 'last.first':
      return `${last}.${first}`;
    case 'lastf':
      return `${last}${f}`;
    case 'last':
      return last;
  }
}

/** Render a full address. */
export function renderEmail(id: PatternId, name: NameParts, domain: string): string | null {
  const local = renderPattern(id, name);
  return local ? `${local}@${domain}` : null;
}

/** Which formats turn this name into exactly this local part. */
export function matchPatterns(local: string, name: NameParts): PatternId[] {
  const target = local.toLowerCase().split('+')[0]!;
  return PATTERN_IDS.filter((id) => renderPattern(id, name) === target);
}

/**
 * Guess the format from the shape of an address alone, when we don't know whose it is.
 * Only unambiguous shapes count: "ava.example" is first.last or last.first,
 * so it votes for first.last, the far more common of the two.
 */
export function shapeOfLocal(local: string): PatternId | null {
  const value = local.toLowerCase().split('+')[0]!;
  const parts = value.split(/([._-])/);
  if (parts.length !== 3) return null;
  const [a, sep, b] = parts as [string, string, string];
  if (!/^[a-z]+$/.test(a) || !/^[a-z]+$/.test(b)) return null;
  if (a.length === 1 && sep === '.' && b.length > 1) return 'f.last';
  if (a.length < 2 || b.length < 2) return sep === '.' && b.length === 1 ? 'first.l' : null;
  if (sep === '.') return 'first.last';
  if (sep === '_') return 'first_last';
  return 'first-last';
}

/** One published address and what it tells us about the format. */
export interface PatternEvidence {
  email: string;
  /** Whose address it is, when we could tell from the page. */
  name?: string;
  sourceUrl?: string;
}

export interface PatternScore {
  id: PatternId;
  /** Weighted number of addresses supporting this format. */
  weight: number;
  /** Published addresses that vote for this format. */
  votes: number;
  /** Of those, addresses where we knew the owner's name and it matched exactly. */
  confirmed: number;
  share: number;
}

export interface LearnedPattern {
  ranked: PatternScore[];
  best: PatternScore | null;
  /** strong: at least two addresses agree and most of the evidence points one way. */
  strength: 'strong' | 'weak' | 'none';
  evidenceCount: number;
}

/** A hint from a third-party page that states the format, e.g. "Acme uses first.last (78%)". */
export interface PatternHint {
  id: PatternId;
  weight: number;
}

/** Learn a company's email format from published addresses and optional hints. */
export function learnPattern(
  evidence: PatternEvidence[],
  hints: PatternHint[] = [],
): LearnedPattern {
  const weights = new Map<PatternId, { weight: number; votes: number; confirmed: number }>();
  const add = (id: PatternId, weight: number, vote: 'exact' | 'shape' | 'hint') => {
    const cur = weights.get(id) ?? { weight: 0, votes: 0, confirmed: 0 };
    cur.weight += weight;
    if (vote !== 'hint') cur.votes += 1;
    if (vote === 'exact') cur.confirmed += 1;
    weights.set(id, cur);
  };

  let counted = 0;
  for (const item of evidence) {
    const local = item.email.split('@')[0] ?? '';
    const name = item.name ? parseName(item.name) : null;
    const exact = name ? matchPatterns(local, name) : [];
    if (exact.length > 0) {
      for (const id of exact) add(id, 1 / exact.length, 'exact');
      counted++;
      continue;
    }
    const shape = shapeOfLocal(local);
    if (shape) {
      add(shape, 0.6, 'shape');
      counted++;
    }
  }
  for (const hint of hints) add(hint.id, hint.weight, 'hint');

  const total = [...weights.values()].reduce((sum, w) => sum + w.weight, 0);
  const ranked: PatternScore[] = [...weights.entries()]
    .map(([id, w]) => ({ id, ...w, share: total ? w.weight / total : 0 }))
    .sort((a, b) => b.weight - a.weight || b.votes - a.votes);

  const best = ranked[0] ?? null;
  let strength: LearnedPattern['strength'] = 'none';
  if (best) strength = best.share >= 0.6 && best.votes >= 2 ? 'strong' : 'weak';
  return { ranked, best, strength, evidenceCount: counted };
}

/** Formats to try in order for one company: learned ones first, then common ones. */
export function patternOrder(learned: LearnedPattern): PatternId[] {
  const order = learned.ranked.map((r) => r.id);
  for (const id of COMMON_PATTERN_ORDER) if (!order.includes(id)) order.push(id);
  return order;
}

/** Parse a format written in prose, e.g. "first.last", "{first}.{last}", "jsmith". */
export function parsePatternText(text: string): PatternId | null {
  const value = text
    .toLowerCase()
    .replace(/[{}[\]<>]/g, '')
    .replace(/firstname|first_name|first name/g, 'first')
    .replace(/lastname|last_name|last name|surname/g, 'last')
    .replace(/first initial|first_initial/g, 'f')
    .replace(/last initial|last_initial/g, 'l')
    .replace(/\s+/g, '')
    .replace(/@.*$/, '');
  if ((PATTERN_IDS as readonly string[]).includes(value)) return value as PatternId;
  const examples: Record<string, PatternId> = {
    'john.smith': 'first.last',
    johnsmith: 'firstlast',
    john: 'first',
    jsmith: 'flast',
    'j.smith': 'f.last',
    john_smith: 'first_last',
    'john-smith': 'first-last',
    johns: 'firstl',
    'john.s': 'first.l',
    'smith.john': 'last.first',
    smithj: 'lastf',
    smith: 'last',
  };
  return examples[value] ?? null;
}
