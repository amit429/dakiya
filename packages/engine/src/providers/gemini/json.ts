import type { z } from 'zod';

/**
 * Pull the first JSON value out of a model reply and validate it.
 * Replies sometimes wrap JSON in prose or code fences, especially when search is on.
 */
export function parseModelJson<T>(
  text: string | undefined,
  schema: z.ZodType<T, unknown>,
): T | null {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  for (const candidate of jsonCandidates(cleaned)) {
    try {
      const parsed = schema.safeParse(JSON.parse(candidate));
      if (parsed.success) return parsed.data;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

function* jsonCandidates(text: string): Generator<string> {
  yield text;
  for (const open of ['{', '[']) {
    const close = open === '{' ? '}' : ']';
    const start = text.indexOf(open);
    const end = text.lastIndexOf(close);
    if (start !== -1 && end > start) yield text.slice(start, end + 1);
  }
}
