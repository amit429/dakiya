import type { Confidence, Employment, EmailHabit } from '../types';

/**
 * How sure we are about one person's address.
 *  4 published   that exact address is on a public page
 *  3 very likely the format is clear and their job is confirmed
 *  2 likely      the format is clear but the job isn't confirmed, or the reverse
 *  1 guess       neither
 */
export function confidenceFor(opts: {
  published: boolean;
  strength: EmailHabit['strength'];
  employment: Employment;
}): Confidence {
  if (opts.published) return 4;
  const clear = opts.strength === 'strong';
  const confirmed = opts.employment === 'confirmed';
  if (clear && confirmed) return 3;
  if (clear || (confirmed && opts.strength === 'weak')) return 2;
  return 1;
}
