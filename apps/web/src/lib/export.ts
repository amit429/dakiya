import type { RankedPerson, ResearchResult } from '@dakiya/engine/types';

const cell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Quote everything and neutralise spreadsheet formulas.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function peopleToCsv(people: RankedPerson[]): string {
  const header = [
    'rank',
    'name',
    'title',
    'email',
    'confidence',
    'backup 1',
    'backup 2',
    'linkedin',
    'location',
  ];
  const rows = people.map((p) => [
    p.rank,
    p.name,
    p.title,
    p.email.primary,
    p.email.label,
    p.email.alternates[0],
    p.email.alternates[1],
    p.linkedinUrl,
    p.location,
  ]);
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadFile(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function resultFileName(result: ResearchResult, ext: string) {
  const slug = (result.company.mailDomain ?? result.company.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `dakiya-${slug || 'search'}-${result.createdAt.slice(0, 10)}.${ext}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
