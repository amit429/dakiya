import { describe, expect, it } from 'vitest';
import {
  asciiFold,
  initials,
  looksLikePersonName,
  nameKey,
  parseName,
} from '../../src/domain/names';

describe('parseName', () => {
  it('splits first and last names', () => {
    expect(parseName('Ava Example')).toMatchObject({ first: 'ava', last: 'example' });
  });

  it('drops honorifics, suffixes and bracketed notes', () => {
    expect(parseName('Dr. Rohan Sample Jr (he/him)')).toMatchObject({
      first: 'rohan',
      last: 'sample',
    });
  });

  it('uses the last token as the surname', () => {
    expect(parseName('Mira de la Demo')).toMatchObject({ first: 'mira', last: 'demo' });
  });

  it('folds accents to plain letters', () => {
    expect(parseName('Zoë Testwéll')).toMatchObject({ first: 'zoe', last: 'testwell' });
  });

  it('keeps one-word names with no surname', () => {
    expect(parseName('Leo')).toMatchObject({ first: 'leo', last: '' });
  });

  it('rejects input with nothing usable', () => {
    expect(parseName('  ')).toBeNull();
    expect(parseName('J')).toBeNull();
  });
});

describe('helpers', () => {
  it('folds to ascii', () => expect(asciiFold("O'Brien-Ünal")).toBe('obrienunal'));
  it('builds stable keys', () => expect(nameKey('Ava  Example')).toBe(nameKey('ava example')));
  it('builds initials', () => expect(initials('Leo Placeholder')).toBe('LP'));
  it('spots person-like names', () => {
    expect(looksLikePersonName('Nia Mockford')).toBe(true);
    expect(looksLikePersonName('engineering')).toBe(false);
  });
});
