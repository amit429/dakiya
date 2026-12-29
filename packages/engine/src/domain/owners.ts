import { asciiFold, parseName } from './names';
import { matchPatterns } from './patterns';

const NAME_RE = /\b([A-Z][\p{L}'’-]+(?:\s+(?:[A-Z]\.|[A-Z][\p{L}'’-]+)){1,2})\b/gu;
const WINDOW = 160;

/**
 * Find whose address this is by looking for a name near it on the page
 * that renders to the same local part under some known format.
 */
export function ownerNear(text: string, index: number, local: string): string | null {
  const start = Math.max(0, index - WINDOW);
  const window = text.slice(start, index + local.length + WINDOW);
  let best: { name: string; distance: number } | null = null;
  for (const match of window.matchAll(NAME_RE)) {
    const candidate = match[1]!;
    const parts = parseName(candidate);
    if (!parts?.last) continue;
    if (matchPatterns(local, parts).length === 0) continue;
    const distance = Math.abs(start + (match.index ?? 0) - index);
    if (!best || distance < best.distance) best = { name: candidate, distance };
  }
  return best?.name ?? null;
}

const COMPANY_NOISE =
  /\b(inc|incorporated|llc|ltd|limited|plc|gmbh|ag|sa|bv|pvt|private|corp|corporation|co|company|group|holdings|technologies|technology|labs|software|solutions|systems|hq|india|global)\b/g;

/** "Acme Technologies Pvt. Ltd." -> "acme". */
export function companyKey(name: string): string {
  return asciiFold(name.toLowerCase().replace(/[.,]/g, ' ').replace(COMPANY_NOISE, ' '));
}

/** True when a job's company refers to the company we researched. */
export function sameCompany(
  jobCompany: string | null,
  jobCompanyUrl: string | null,
  target: { name: string; linkedinUrl: string | null; mailDomain: string | null },
): boolean {
  if (jobCompanyUrl && target.linkedinUrl) {
    const slug = (u: string) => u.toLowerCase().match(/linkedin\.com\/company\/([^/?#]+)/)?.[1];
    const a = slug(jobCompanyUrl);
    if (a && a === slug(target.linkedinUrl)) return true;
  }
  if (!jobCompany) return false;
  const a = companyKey(jobCompany);
  const b = companyKey(target.name);
  const label = target.mailDomain ? asciiFold(target.mailDomain.split('.')[0] ?? '') : '';
  if (!a) return false;
  return (
    a === b ||
    (b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) ||
    (label.length >= 4 && a === label)
  );
}
