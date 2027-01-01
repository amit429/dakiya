import type { Page, Team, Seniority } from '../types';

// Ports: the pipeline depends only on these interfaces, so each provider can be
// replaced with a fake in tests or swapped for another service later.

export type FetchOutcome =
  | { ok: true; page: Page }
  | {
      ok: false;
      url: string;
      reason: 'blocked' | 'robots' | 'not_found' | 'unsupported' | 'error';
    };

export interface PageFetcher {
  fetchPage(url: string, signal: AbortSignal): Promise<FetchOutcome>;
  /** A page plus every link on it, used to find team, press and blog pages. */
  fetchLinks(
    url: string,
    signal: AbortSignal,
  ): Promise<{ page: Page | null; links: { href: string; text: string }[] }>;
  /** URLs a site lists in its sitemap. */
  sitemapUrls(origin: string, signal: AbortSignal, limit?: number): Promise<string[]>;
}

export interface CompanyFacts {
  name: string;
  website: string | null;
  linkedinUrl: string | null;
  description: string | null;
}

export interface PageLead {
  url: string;
  why: string;
}

export interface PersonLead {
  name: string;
  title: string | null;
  linkedinUrl: string | null;
  location: string | null;
  sourceUrl: string | null;
}

/** Where a person named without a company works now, when search makes it clear. */
export interface EmployerLead extends PersonLead {
  company: string;
  companyWebsite: string | null;
}

export interface FormatHint {
  format: string;
  share: number | null;
  sourceUrl: string | null;
}

export interface PeopleQuery {
  company: string;
  domain: string | null;
  team: Team;
  seniority: Seniority;
  region?: string;
}

/** The language model: finds things on the web and reads text we fetched. */
export interface ResearchModel {
  findCompany(query: string, signal: AbortSignal): Promise<CompanyFacts | null>;
  findPages(
    company: string,
    domain: string,
    team: Team | null,
    signal: AbortSignal,
  ): Promise<PageLead[]>;
  findPeople(query: PeopleQuery, signal: AbortSignal): Promise<PersonLead[]>;
  findPerson(name: string, company: string, signal: AbortSignal): Promise<PersonLead | null>;
  /** Null when the person can't be found or the name fits more than one person. */
  findEmployer(name: string, signal: AbortSignal): Promise<EmployerLead | null>;
  readPeople(
    company: string,
    team: Team | null,
    pages: Page[],
    signal: AbortSignal,
  ): Promise<PersonLead[]>;
  findFormatHint(company: string, domain: string, signal: AbortSignal): Promise<FormatHint | null>;
}

export interface LinkedInExperience {
  title: string | null;
  company: string | null;
  companyUrl: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface LinkedInProfile {
  url: string;
  name: string | null;
  headline: string | null;
  location: string | null;
  experienceHidden: boolean;
  experience: LinkedInExperience[];
}

export interface LinkedInCompany {
  url: string;
  name: string | null;
  website: string | null;
  description: string | null;
  industry: string | null;
}

/** LurkAPI: public LinkedIn data and pages our own fetcher can't get. */
export interface PublicDataApi {
  profile(url: string, signal: AbortSignal): Promise<LinkedInProfile | null>;
  company(url: string, signal: AbortSignal): Promise<LinkedInCompany | null>;
  scrape(url: string, signal: AbortSignal): Promise<Page | null>;
  /** Credits spent by this client so far. */
  readonly creditsUsed: number;
}

export interface Cache {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlMs: number): void;
}
