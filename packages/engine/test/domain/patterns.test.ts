import { describe, expect, it } from 'vitest';
import { parseName } from '../../src/domain/names';
import {
  learnPattern,
  matchPatterns,
  parsePatternText,
  patternOrder,
  renderEmail,
  shapeOfLocal,
} from '../../src/domain/patterns';

const ava = parseName('Ava Example')!;

describe('renderEmail', () => {
  it('renders each common format', () => {
    expect(renderEmail('first.last', ava, 'acme.example')).toBe('ava.example@acme.example');
    expect(renderEmail('flast', ava, 'acme.example')).toBe('aexample@acme.example');
    expect(renderEmail('first', ava, 'acme.example')).toBe('ava@acme.example');
    expect(renderEmail('lastf', ava, 'acme.example')).toBe('examplea@acme.example');
  });

  it('refuses formats that need a missing surname', () => {
    expect(renderEmail('first.last', parseName('Leo')!, 'acme.example')).toBeNull();
    expect(renderEmail('first', parseName('Leo')!, 'acme.example')).toBe('leo@acme.example');
  });
});

describe('matchPatterns', () => {
  it('finds the format that produced an address', () => {
    expect(matchPatterns('aexample', ava)).toEqual(['flast']);
  });

  it('ignores plus tags', () => {
    expect(matchPatterns('ava.example+news', ava)).toEqual(['first.last']);
  });
});

describe('shapeOfLocal', () => {
  it('reads unambiguous shapes', () => {
    expect(shapeOfLocal('mira.demo')).toBe('first.last');
    expect(shapeOfLocal('mira_demo')).toBe('first_last');
    expect(shapeOfLocal('m.demo')).toBe('f.last');
  });

  it('gives up on single tokens', () => {
    expect(shapeOfLocal('mdemo')).toBeNull();
  });
});

describe('learnPattern', () => {
  it('picks the format most addresses agree on', () => {
    const learned = learnPattern([
      { email: 'ava.example@acme.example', name: 'Ava Example' },
      { email: 'mira.demo@acme.example', name: 'Mira Demo' },
      { email: 'sam.sandbox@acme.example' },
      { email: 'jdoe@acme.example', name: 'Jo Doe' },
    ]);
    expect(learned.best?.id).toBe('first.last');
    expect(learned.best?.votes).toBe(3);
    expect(learned.strength).toBe('strong');
  });

  it('stays weak with a single address', () => {
    expect(
      learnPattern([{ email: 'ava.example@acme.example', name: 'Ava Example' }]).strength,
    ).toBe('weak');
  });

  it('does not call a hint alone strong', () => {
    const learned = learnPattern([], [{ id: 'flast', weight: 1.5 }]);
    expect(learned.best?.id).toBe('flast');
    expect(learned.strength).toBe('weak');
  });

  it('has no answer without evidence', () => {
    expect(learnPattern([])).toMatchObject({ best: null, strength: 'none' });
  });

  it('falls back to common formats after learned ones', () => {
    const learned = learnPattern([{ email: 'jdoe@acme.example', name: 'Jo Doe' }]);
    expect(patternOrder(learned).slice(0, 3)).toEqual(['flast', 'first.last', 'first']);
  });
});

describe('parsePatternText', () => {
  it('understands written formats and examples', () => {
    expect(parsePatternText('{first}.{last}')).toBe('first.last');
    expect(parsePatternText('first initial last name')).toBe('flast');
    expect(parsePatternText('jsmith@acme.com')).toBe('flast');
    expect(parsePatternText('something else')).toBeNull();
  });
});
