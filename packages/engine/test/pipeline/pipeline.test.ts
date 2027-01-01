import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config';
import { NoCache } from '../../src/providers/memory-cache';
import type {
  FetchOutcome,
  LinkedInProfile,
  PageFetcher,
  PublicDataApi,
  ResearchModel,
} from '../../src/providers/types';
import { runResearch, ResearchError } from '../../src/pipeline/runner';
import type { EngineDeps } from '../../src/pipeline/context';
import type { Page, RunEvent } from '../../src/types';

// A made-up company. Every name and address here is fake.
const PAGES: Record<string, string> = {
  'https://acme.example': 'Acme builds payment software. Meet our team on the team page.',
  'https://acme.example/press/series-b':
    'Acme raises Series B. For interviews, contact Ava Example at ava.example@acme.example. General: press@acme.example',
  'https://talks.example/devconf.pdf':
    'Thanks for listening! Questions: Mira Demo, mira.demo@acme.example',
  'https://acme.example/blog/scaling':
    'Written by Sam Sandbox (sam.sandbox@acme.example) and Leo Placeholder, engineering manager for Platform.',
  'https://acme.example/about/team':
    'Rohan Sample leads Payments engineering. Nia Mockford is a principal engineer.',
};

class FakeFetcher implements PageFetcher {
  async fetchPage(url: string): Promise<FetchOutcome> {
    const text = PAGES[url.replace(/\/$/, '')];
    if (!text) return { ok: false, url, reason: 'not_found' };
    const page: Page = {
      url,
      title: url.split('/').pop() || 'Acme',
      text,
      via: 'direct',
      kind: 'html',
    };
    return { ok: true, page };
  }
  async fetchLinks(url: string) {
    return {
      page: null,
      links: [
        { href: `${url}/about/team`, text: 'Team' },
        { href: `${url}/blog/scaling`, text: 'Blog' },
        { href: `${url}/pricing`, text: 'Pricing' },
      ],
    };
  }
  async sitemapUrls() {
    return [];
  }
}

const model: ResearchModel = {
  findCompany: async () => ({
    name: 'Acme',
    website: 'https://acme.example',
    linkedinUrl: 'https://www.linkedin.com/company/acme-example',
    description: 'Payments',
  }),
  findPages: async () => [
    { url: 'https://acme.example/press/series-b', why: 'press contact' },
    { url: 'https://talks.example/devconf.pdf', why: 'slides' },
  ],
  findPeople: async () => [
    {
      name: 'Ava Example',
      title: 'VP of Engineering',
      linkedinUrl: 'https://www.linkedin.com/in/ava-example',
      location: 'Pune',
      sourceUrl: null,
    },
    {
      name: 'Rohan Sample',
      title: 'Engineering manager, Payments',
      linkedinUrl: 'https://www.linkedin.com/in/rohan-sample',
      location: null,
      sourceUrl: null,
    },
    {
      name: 'Ivy Lorem',
      title: 'Staff engineer',
      linkedinUrl: 'https://www.linkedin.com/in/ivy-lorem',
      location: null,
      sourceUrl: null,
    },
    {
      name: 'Kabir Draft',
      title: 'Account executive',
      linkedinUrl: null,
      location: null,
      sourceUrl: null,
    },
  ],
  findPerson: async (name) => ({
    name,
    title: 'Principal engineer',
    linkedinUrl: null,
    location: null,
    sourceUrl: null,
  }),
  findEmployer: async (name) => ({
    name,
    company: 'Acme',
    companyWebsite: 'https://acme.example',
    title: 'Principal engineer',
    linkedinUrl: null,
    location: null,
    sourceUrl: null,
  }),
  readPeople: async () => [
    {
      name: 'Leo Placeholder',
      title: 'Engineering manager, Platform',
      linkedinUrl: null,
      location: null,
      sourceUrl: 'https://acme.example/blog/scaling',
    },
    {
      name: 'Nia Mockford',
      title: 'Principal engineer',
      linkedinUrl: null,
      location: null,
      sourceUrl: 'https://acme.example/about/team',
    },
  ],
  findFormatHint: async () => ({ format: 'first.last', share: 80, sourceUrl: null }),
};

const profiles: Record<string, LinkedInProfile> = {
  'https://www.linkedin.com/in/ava-example': profile('Ava Example', 'VP of Engineering', 'Acme'),
  'https://www.linkedin.com/in/rohan-sample': profile(
    'Rohan Sample',
    'Engineering Manager',
    'Acme Inc.',
  ),
  'https://www.linkedin.com/in/ivy-lorem': profile('Ivy Lorem', 'Staff engineer', 'Elsewhere Ltd'),
};

function profile(name: string, title: string, company: string): LinkedInProfile {
  return {
    url: '',
    name,
    headline: null,
    location: null,
    experienceHidden: false,
    experience: [{ title, company, companyUrl: null, startDate: '2022', endDate: null }],
  };
}

const lurk: PublicDataApi = {
  creditsUsed: 0,
  profile: async (url) => profiles[url] ?? null,
  company: async () => ({
    url: '',
    name: 'Acme',
    website: 'https://acme.example',
    description: null,
    industry: 'Software',
  }),
  scrape: async () => null,
};

function deps(overrides: Partial<EngineDeps> = {}): EngineDeps {
  return {
    config: loadConfig({ BLOCKED_DOMAINS: 'optedout.example' }),
    fetcher: new FakeFetcher(),
    model,
    lurk,
    cache: new NoCache(),
    newId: () => 'run-1',
    ...overrides,
  };
}

describe('runResearch: team search', () => {
  it('finds the format, drops people who left and ranks the rest', async () => {
    const events: RunEvent[] = [];
    const result = await runResearch(
      { mode: 'team', company: 'Acme', team: 'engineering' },
      deps(),
      { onEvent: (e) => events.push(e) },
    );

    expect(result.company.mailDomain).toBe('acme.example');
    expect(result.habit.best?.id).toBe('first.last');
    expect(result.habit.strength).toBe('strong');
    expect(result.habit.hintAgrees).toBe(true);
    expect(result.addresses.find((a) => a.email === 'press@acme.example')?.kind).toBe('shared');

    const names = result.people.map((p) => p.name);
    expect(names).not.toContain('Ivy Lorem');
    expect(names[0]).toBe('Ava Example');
    expect(names.indexOf('Kabir Draft')).toBeGreaterThan(names.indexOf('Nia Mockford'));

    const ava = result.people[0]!;
    expect(ava.email).toMatchObject({
      primary: 'ava.example@acme.example',
      confidence: 4,
      label: 'Published',
    });
    const rohan = result.people.find((p) => p.name === 'Rohan Sample')!;
    expect(rohan.employment).toBe('confirmed');
    expect(rohan.email).toMatchObject({ primary: 'rohan.sample@acme.example', confidence: 3 });
    expect(rohan.email.alternates).toHaveLength(2);
    const nia = result.people.find((p) => p.name === 'Nia Mockford')!;
    expect(nia.email.confidence).toBe(2);

    const finished = events.filter((e) => e.type === 'step.finished');
    expect(finished).toHaveLength(9);
    expect(events.at(-1)?.type).toBe('run.finished');
  });

  it('still works without LurkAPI, with nobody confirmed', async () => {
    const result = await runResearch(
      { mode: 'team', company: 'acme.example', team: 'engineering' },
      deps({ lurk: null }),
    );
    expect(result.people.some((p) => p.employment === 'confirmed')).toBe(false);
    expect(result.warnings.join(' ')).toMatch(/LurkAPI/);
    expect(result.people.find((p) => p.name === 'Ivy Lorem')).toBeDefined();
  });

  it('works from the website alone without Gemini', async () => {
    const result = await runResearch(
      { mode: 'team', company: 'acme.example', team: 'engineering' },
      deps({ model: null }),
    );
    expect(result.company.mailDomain).toBe('acme.example');
    // Only the site's own blog is found without search, so its author is the one lead.
    expect(result.people.map((p) => p.name)).toEqual(['Sam Sandbox']);
    expect(result.people[0]!.email).toMatchObject({
      primary: 'sam.sandbox@acme.example',
      confidence: 4,
    });
  });
});

describe('runResearch: one person', () => {
  it('writes the address for a named person', async () => {
    const result = await runResearch(
      { mode: 'person', person: 'Nia Mockford', company: 'Acme' },
      deps(),
    );
    expect(result.people).toHaveLength(1);
    expect(result.people[0]).toMatchObject({ name: 'Nia Mockford', title: 'Principal engineer' });
    expect(result.people[0]!.email.primary).toBe('nia.mockford@acme.example');
  });

  it('reads the employer from a LinkedIn profile', async () => {
    const result = await runResearch(
      { mode: 'person', person: 'linkedin.com/in/rohan-sample' },
      deps(),
    );
    expect(result.people[0]).toMatchObject({ name: 'Rohan Sample', employment: 'confirmed' });
  });

  it('looks up the employer when only a name is given', async () => {
    const result = await runResearch({ mode: 'person', person: 'Nia Mockford' }, deps());
    expect(result.company.mailDomain).toBe('acme.example');
    expect(result.people[0]).toMatchObject({ name: 'Nia Mockford', title: 'Principal engineer' });
    expect(result.people[0]!.email.primary).toBe('nia.mockford@acme.example');
  });

  it('asks for the company when the employer lookup is unsure', async () => {
    const unsure = { ...model, findEmployer: async () => null };
    await expect(
      runResearch({ mode: 'person', person: 'Nia Mockford' }, deps({ model: unsure })),
    ).rejects.toMatchObject({ code: 'need_company', step: 'discover' });
  });

  it('asks for the company when there is no model to look it up', async () => {
    await expect(
      runResearch({ mode: 'person', person: 'Nia Mockford' }, deps({ model: null })),
    ).rejects.toMatchObject({ code: 'need_company', step: 'discover' });
  });
});

describe('runResearch: refusals', () => {
  it('rejects bad requests', async () => {
    await expect(
      runResearch({ mode: 'team', company: 'A', team: 'engineering' }, deps()),
    ).rejects.toMatchObject({
      code: 'invalid_request',
    });
  });

  it('never searches opted-out companies', async () => {
    await expect(
      runResearch({ mode: 'team', company: 'optedout.example', team: 'engineering' }, deps()),
    ).rejects.toMatchObject({ code: 'blocked' });
  });

  it('honours the user skip list', async () => {
    await expect(
      runResearch(
        { mode: 'team', company: 'Acme', team: 'engineering', skipDomains: ['acme.example'] },
        deps(),
      ),
    ).rejects.toMatchObject({ code: 'skipped' });
  });

  it('says so when the company cannot be found', async () => {
    const lost = { ...model, findCompany: async () => null };
    const error = await runResearch(
      { mode: 'team', company: 'Nowhere Co', team: 'design' },
      deps({ model: lost }),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ResearchError);
    expect((error as ResearchError).code).toBe('company_not_found');
  });

  it('stops when cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      runResearch({ mode: 'team', company: 'Acme', team: 'engineering' }, deps(), {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
