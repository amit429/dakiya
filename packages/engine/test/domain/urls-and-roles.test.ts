import { describe, expect, it } from 'vitest';
import { confidenceFor } from '../../src/domain/confidence';
import { matchesTeam, seniorityFit, seniorityLevel } from '../../src/domain/roles';
import {
  canonicalLinkedInUrl,
  isLinkedInCompanyUrl,
  isLinkedInProfileUrl,
  looksLikeDomain,
  nameFromLinkedInSlug,
  normalizePageUrl,
  registrableDomain,
} from '../../src/domain/urls';

describe('urls', () => {
  it('finds the registrable domain', () => {
    expect(registrableDomain('www.blog.acme.example')).toBe('acme.example');
    expect(registrableDomain('careers.acme.co.uk')).toBe('acme.co.uk');
  });

  it('tells domains from company names', () => {
    expect(looksLikeDomain('acme.example')).toBe(true);
    expect(looksLikeDomain('https://acme.example/about')).toBe(true);
    expect(looksLikeDomain('Acme Corp')).toBe(false);
  });

  it('recognises LinkedIn links', () => {
    expect(isLinkedInProfileUrl('linkedin.com/in/ava-example-12ab')).toBe(true);
    expect(isLinkedInCompanyUrl('https://www.linkedin.com/company/acme/about/')).toBe(true);
    expect(canonicalLinkedInUrl('https://in.linkedin.com/in/ava-example?trk=x')).toBe(
      'https://www.linkedin.com/in/ava-example',
    );
  });

  it('reads a name from a profile slug', () => {
    expect(nameFromLinkedInSlug('linkedin.com/in/ava-example-12ab34')).toBe('Ava Example');
    expect(nameFromLinkedInSlug('linkedin.com/in/ae99')).toBeNull();
  });

  it('normalises page links', () => {
    expect(normalizePageUrl('HTTPS://Acme.example/team/?utm_source=x#top')).toBe(
      'https://acme.example/team',
    );
  });
});

describe('roles', () => {
  it('ranks titles by seniority', () => {
    expect(seniorityLevel('VP of Engineering')).toBeGreaterThan(
      seniorityLevel('Engineering manager'),
    );
    expect(seniorityLevel('Senior engineer')).toBeLessThan(seniorityLevel('Staff engineer'));
  });

  it('matches titles to teams', () => {
    expect(matchesTeam('Staff engineer, Data platform', 'engineering')).toBe(true);
    expect(matchesTeam('Account executive', 'engineering')).toBe(false);
  });

  it('prefers leaders when asked', () => {
    expect(seniorityFit(5, 'leaders')).toBeGreaterThan(seniorityFit(2, 'leaders'));
    expect(seniorityFit(2.5, 'senior')).toBeGreaterThan(seniorityFit(5, 'senior'));
  });
});

describe('confidenceFor', () => {
  it('maps evidence to the four levels', () => {
    expect(confidenceFor({ published: true, strength: 'none', employment: 'unknown' })).toBe(4);
    expect(confidenceFor({ published: false, strength: 'strong', employment: 'confirmed' })).toBe(
      3,
    );
    expect(confidenceFor({ published: false, strength: 'strong', employment: 'unknown' })).toBe(2);
    expect(confidenceFor({ published: false, strength: 'weak', employment: 'confirmed' })).toBe(2);
    expect(confidenceFor({ published: false, strength: 'weak', employment: 'unknown' })).toBe(1);
  });
});
