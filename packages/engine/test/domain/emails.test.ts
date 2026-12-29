import { describe, expect, it } from 'vitest';
import {
  belongsToDomain,
  deobfuscate,
  extractEmails,
  isRoleAddress,
} from '../../src/domain/emails';

describe('extractEmails', () => {
  it('finds addresses and lowercases them', () => {
    const found = extractEmails('Contact Ava.Example@Acme.example or press@acme.example.');
    expect(found.map((f) => f.email)).toEqual(['ava.example@acme.example', 'press@acme.example']);
  });

  it('removes duplicates', () => {
    expect(extractEmails('a.b@acme.example a.b@acme.example')).toHaveLength(1);
  });

  it('ignores image file names and placeholder domains', () => {
    expect(extractEmails('logo@2x.png you@example.com')).toHaveLength(0);
  });

  it('reads obfuscated addresses', () => {
    expect(extractEmails('mira.demo [at] acme [dot] example')[0]?.email).toBe(
      'mira.demo@acme.example',
    );
  });

  it('records where each address sits in the text', () => {
    const text = 'Email: ivy.lorem@acme.example';
    expect(extractEmails(text)[0]?.index).toBe(text.indexOf('ivy'));
  });
});

describe('address helpers', () => {
  it('spots shared inboxes', () => {
    expect(isRoleAddress('press')).toBe(true);
    expect(isRoleAddress('careers2')).toBe(true);
    expect(isRoleAddress('ava.example')).toBe(false);
  });

  it('matches subdomains of the mail domain', () => {
    expect(belongsToDomain('eu.acme.example', 'acme.example')).toBe(true);
    expect(belongsToDomain('notacme.example', 'acme.example')).toBe(false);
  });

  it('leaves plain text alone', () => {
    expect(deobfuscate('meet at noon')).toBe('meet at noon');
  });
});
