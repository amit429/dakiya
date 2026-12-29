import { describe, expect, it } from 'vitest';
import type { RankedPerson, RunEvent } from '@dakiya/engine/types';
import { initialRunState, runReducer, type RunState } from '@/features/research/run-state';
import { paramsToQuery, queryToParams, toRequest } from '@/features/research/request-params';
import { DEFAULT_SETTINGS } from '@/features/settings/settings-store';
import { peopleToCsv } from '@/lib/export';
import { RateLimiter } from '@/server/rate-limit';

const apply = (events: RunEvent[]) =>
  events.reduce<RunState>(
    (s, event) => runReducer(s, { type: 'event', event, at: 1000 }),
    runReducer(initialRunState(), { type: 'connect', at: 0 }),
  );

describe('run reducer', () => {
  it('moves a step from queued to running to done', () => {
    const s = apply([
      { type: 'step.started', step: 'input', at: '' },
      { type: 'step.line', step: 'input', line: { key: 'company', value: 'acme.example' } },
    ]);
    expect(s.phase).toBe('running');
    expect(s.steps[0]).toMatchObject({ status: 'running', lines: [{ value: 'acme.example' }] });
    expect(s.steps[1]!.status).toBe('queued');

    const done = runReducer(s, {
      type: 'event',
      at: 2000,
      event: { type: 'step.finished', step: 'input', status: 'done', summary: 'ok', ms: 5 },
    });
    expect(done.steps[0]).toMatchObject({ status: 'done', summary: 'ok', ms: 5 });
  });

  it('marks the running step failed and records when the run ended', () => {
    const s = apply([
      { type: 'step.started', step: 'discover', at: '' },
      { type: 'run.failed', code: 'company_not_found', message: 'Not found' },
    ]);
    expect(s.phase).toBe('failed');
    expect(s.error?.code).toBe('company_not_found');
    expect(s.steps[1]!.status).toBe('failed');
    expect(s.endedAt).toBe(1000);
  });
});

describe('search params', () => {
  it('round-trips a team search through the URL', () => {
    const q = {
      mode: 'team',
      company: 'acme.example',
      team: 'design',
      seniority: 'any',
      region: 'India',
    } as const;
    expect(paramsToQuery(queryToParams(q))).toEqual(q);
  });

  it('falls back on unknown values and rejects empty searches', () => {
    expect(paramsToQuery(new URLSearchParams('company=acme.example&team=nope'))).toMatchObject({
      team: 'engineering',
      seniority: 'leaders',
    });
    expect(paramsToQuery(new URLSearchParams('mode=team&company=a'))).toBeNull();
    expect(paramsToQuery(new URLSearchParams('mode=person'))).toBeNull();
  });

  it('adds the goal and skip list from settings, never from the URL', () => {
    const req = toRequest(
      { mode: 'person', person: 'Ava Example', company: '' },
      { ...DEFAULT_SETTINGS, goal: 'job', skipDomains: ['mine.example'] },
    );
    expect(req).toEqual({
      mode: 'person',
      person: 'Ava Example',
      company: undefined,
      goal: 'job',
      skipDomains: ['mine.example'],
    });
  });
});

describe('csv export', () => {
  it('quotes values and neutralises formulas', () => {
    const person = {
      rank: 1,
      name: 'Ava "AE" Example',
      title: '=HYPERLINK("x")',
      linkedinUrl: null,
      location: null,
      email: {
        primary: 'ava.example@acme.example',
        alternates: ['aexample@acme.example'],
        confidence: 3,
        label: 'Very likely',
      },
    } as unknown as RankedPerson;
    const [, row] = peopleToCsv([person]).split('\r\n');
    expect(row).toContain('"Ava ""AE"" Example"');
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
    expect(row).toContain('"aexample@acme.example"');
  });
});

describe('rate limiter', () => {
  it('allows the limit per window, then reports when to retry', () => {
    let now = 0;
    const limiter = new RateLimiter(2, 60_000, () => now);
    expect(limiter.take('a').ok).toBe(true);
    expect(limiter.take('a').ok).toBe(true);
    const blocked = limiter.take('a');
    expect(blocked).toMatchObject({ ok: false, retryAfter: 60 });
    expect(limiter.take('b').ok).toBe(true);
    now = 60_001;
    expect(limiter.take('a').ok).toBe(true);
  });
});
