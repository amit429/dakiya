/** A person's name broken into the parts email formats are built from. */
export interface NameParts {
  full: string;
  first: string;
  last: string;
  /** Lowercase ASCII tokens, honorifics and suffixes removed. */
  tokens: string[];
}

const HONORIFICS = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'prof', 'sir', 'shri', 'smt']);
const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'phd', 'md', 'mba']);

/** Lowercase, strip accents and keep only a–z. */
export function asciiFold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/**
 * Split a display name into first and last parts.
 * Returns null when there is nothing usable, such as a single initial.
 */
export function parseName(full: string): NameParts | null {
  const cleaned = full
    .replace(/\(.*?\)/g, ' ')
    .replace(/[,|·•].*$/, ' ')
    .trim();
  const tokens = cleaned
    .split(/[\s\-‐–]+/)
    .map(asciiFold)
    .filter((t) => t.length > 0 && !HONORIFICS.has(t) && !SUFFIXES.has(t));
  if (tokens.length === 0) return null;
  const first = tokens[0]!;
  const last = tokens.length > 1 ? tokens[tokens.length - 1]! : '';
  if (first.length < 2 && last.length < 2) return null;
  return { full: cleaned.replace(/\s+/g, ' '), first, last, tokens };
}

/** A stable key for de-duplicating the same person found in different places. */
export function nameKey(full: string): string {
  const parts = parseName(full);
  if (!parts) return asciiFold(full);
  return `${parts.first}|${parts.last}`;
}

/** Two-letter initials for avatars. */
export function initials(full: string): string {
  const words = full.trim().split(/\s+/).filter(Boolean);
  const a = words[0]?.[0] ?? '';
  const b = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (a + b).toUpperCase();
}

/** True when text looks like a real person's name rather than a heading. */
export function looksLikePersonName(text: string): boolean {
  const words = text.trim().split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((w) => /^[A-Z][\p{L}'’.-]+$/u.test(w) || /^[A-Z]\.?$/.test(w));
}
