import { learnPattern, parsePatternText, type PatternHint } from '../../domain/patterns';
import type { Step } from '../context';

/** Step 5: learn the company's email format from the published addresses. */
export const habitStep: Step = {
  id: 'habit',
  async run(ctx) {
    const { company, addresses } = ctx.state;
    const { model } = ctx.deps;
    const personal = addresses.filter((a) => a.kind === 'personal');

    let hint: PatternHint | null = null;
    if (model) {
      const found = await ctx.attempt(
        'Format search',
        () => model.findFormatHint(company.name, company.mailDomain!, ctx.signal),
        null,
      );
      const id = found ? parsePatternText(found.format) : null;
      if (id) hint = { id, weight: 1 + (found?.share ?? 50) / 100 };
    }

    const learned = learnPattern(
      personal.map((a) => ({ email: a.email, name: a.name ?? undefined, sourceUrl: a.sourceUrl })),
      hint ? [hint] : [],
    );
    ctx.state.learned = learned;
    ctx.state.hintAgrees = !!hint && hint.id === learned.best?.id;

    const total = learned.evidenceCount;
    for (const p of learned.ranked.slice(0, 2)) {
      ctx.line('habit', {
        value: p.id,
        tag: total ? `${p.votes} of ${total}` : 'stated online',
        bar: Math.round(p.share * 100),
      });
    }
    if (hint) {
      ctx.line('habit', {
        key: 'online',
        value: `format pages say ${hint.id}`,
        tone: ctx.state.hintAgrees ? 'ok' : 'dim',
      });
    }
    if (learned.best) {
      ctx.line('habit', {
        key: 'habit',
        value: `${learned.best.id}@${company.mailDomain}`,
        tone: 'mark',
      });
    } else {
      ctx.line('habit', { value: 'nothing published yet', tone: 'dim' });
    }

    const summary =
      learned.strength === 'strong'
        ? 'confidence high'
        : learned.strength === 'weak'
          ? 'confidence low'
          : 'using common formats';
    return { status: 'done', summary };
  },
};
