import { nameKey } from '../../domain/names';
import {
  canonicalLinkedInUrl,
  isLinkedInCompanyUrl,
  isLinkedInProfileUrl,
  looksLikeDomain,
  nameFromLinkedInSlug,
  registrableDomain,
  toUrl,
} from '../../domain/urls';
import type { CompanyFacts, LinkedInProfile } from '../../providers/types';
import type { Company } from '../../types';
import { StepError, type RunContext, type Step } from '../context';
import { assertAllowed } from './input';

const DAY = 24 * 60 * 60 * 1000;

/** Step 2: work out which company this is, its website and its mail domain. */
export const discoverStep: Step = {
  id: 'discover',
  critical: true,
  async run(ctx) {
    const companyQuery =
      ctx.request.mode === 'person' ? await resolveTarget(ctx) : ctx.request.company;
    const company = await resolveCompany(ctx, companyQuery);
    if (!company.website || !company.mailDomain) {
      throw new StepError(
        'company_not_found',
        `Couldn't find a website for "${companyQuery}". Try its web address.`,
      );
    }
    assertAllowed(company.mailDomain, ctx.deps.config.blockedDomains, ctx.request.skipDomains);
    ctx.state.company = company;

    ctx.line('discover', { key: 'name', value: company.name });
    ctx.line('discover', {
      key: 'website',
      value: hostOf(company.website),
      tag: 'found',
      tone: 'ok',
    });
    ctx.line('discover', { key: 'mail', value: company.mailDomain });
    ctx.line('discover', {
      key: 'linkedin',
      value: company.linkedinUrl ? 'company page found' : 'not found',
      tone: company.linkedinUrl ? undefined : 'dim',
    });
    return { status: 'done', summary: company.mailDomain };
  },
};

/** Single-person searches: who is it, and where do they work? Returns the company to research. */
async function resolveTarget(ctx: RunContext): Promise<string> {
  const r = ctx.request;
  if (r.mode !== 'person') return '';
  const { lurk } = ctx.deps;

  if (isLinkedInProfileUrl(r.person)) {
    const url = canonicalLinkedInUrl(r.person)!;
    const profile = lurk
      ? await ctx.attempt('LinkedIn profile', () => cachedProfile(ctx, url), null)
      : null;
    const current = profile?.experience.find((e) => !e.endDate || /present/i.test(e.endDate));
    const name = profile?.name ?? nameFromLinkedInSlug(url);
    if (!name)
      throw new StepError(
        'person_not_found',
        "Couldn't read a name from that profile. Type their name instead.",
      );
    ctx.state.target = {
      name,
      title: current?.title ?? profile?.headline ?? null,
      linkedinUrl: url,
      location: profile?.location ?? null,
    };
    const company = r.company || current?.companyUrl || current?.company;
    if (!company)
      throw new StepError(
        'need_company',
        `${name}'s profile hides their employer. Add the company they work at.`,
      );
    return company;
  }

  ctx.state.target = { name: r.person, title: null, linkedinUrl: null, location: null };
  if (r.company) return r.company;
  return findEmployer(ctx, r.person);
}

/** A name without a company: search for where they work now, or ask for the company. */
async function findEmployer(ctx: RunContext, name: string): Promise<string> {
  const { model } = ctx.deps;
  if (!model) throw new StepError('need_company', `Add the company ${name} works at.`);
  const found = await ctx.attempt(
    'Employer search',
    () => model.findEmployer(name, ctx.signal),
    null,
  );
  if (!found)
    throw new StepError(
      'need_company',
      `Couldn't tell where ${name} works. Add their company, or paste their LinkedIn profile.`,
    );

  const target = ctx.state.target!;
  if (nameKey(found.name) === nameKey(name)) {
    target.title = found.title;
    target.linkedinUrl = found.linkedinUrl ? canonicalLinkedInUrl(found.linkedinUrl) : null;
    target.location = found.location;
  }
  ctx.line('discover', { key: 'works at', value: found.company, tag: 'looked up' });
  return found.companyWebsite ?? found.company;
}

async function resolveCompany(ctx: RunContext, query: string): Promise<Company> {
  const key = `company:${query.toLowerCase().trim()}`;
  const cached = ctx.deps.cache.get<Company>(key);
  if (cached) return cached;

  const { model, lurk } = ctx.deps;
  let facts: CompanyFacts | null = null;
  let industry: string | null = null;

  if (isLinkedInCompanyUrl(query)) {
    const url = canonicalLinkedInUrl(query)!;
    const page = lurk
      ? await ctx.attempt('LinkedIn company page', () => lurk.company(url, ctx.signal), null)
      : null;
    facts = page
      ? {
          name: page.name ?? query,
          website: page.website,
          linkedinUrl: url,
          description: page.description,
        }
      : null;
    industry = page?.industry ?? null;
    if (!facts && model)
      facts = await ctx.attempt('Company search', () => model.findCompany(query, ctx.signal), null);
  } else if (looksLikeDomain(query)) {
    const host = toUrl(query)!.hostname;
    const found = model
      ? await ctx.attempt('Company search', () => model.findCompany(host, ctx.signal), null)
      : null;
    facts = {
      name: found?.name ?? titleCase(registrableDomain(host).split('.')[0] ?? host),
      website: `https://${host}`,
      linkedinUrl: found?.linkedinUrl ?? null,
      description: found?.description ?? null,
    };
  } else if (model) {
    facts = await ctx.attempt('Company search', () => model.findCompany(query, ctx.signal), null);
  } else {
    ctx.warn('Without a Gemini key, type the company website instead of its name.');
  }

  // A LinkedIn company page is the most reliable source for the website.
  if (facts?.linkedinUrl && lurk && !isLinkedInCompanyUrl(query)) {
    const url = canonicalLinkedInUrl(facts.linkedinUrl);
    const page = url
      ? await ctx.attempt('LinkedIn company page', () => lurk.company(url, ctx.signal), null)
      : null;
    if (page?.website && !facts.website) facts.website = page.website;
    if (url) facts.linkedinUrl = url;
    industry = page?.industry ?? industry;
    facts.description ??= page?.description ?? null;
  }

  const site = facts?.website ? toUrl(facts.website) : null;
  const company: Company = {
    name: facts?.name ?? query,
    website: site ? site.origin : null,
    mailDomain: site ? registrableDomain(site.hostname) : null,
    linkedinUrl: facts?.linkedinUrl ? canonicalLinkedInUrl(facts.linkedinUrl) : null,
    description: facts?.description ?? null,
    industry,
  };
  if (company.website) ctx.deps.cache.set(key, company, DAY);
  return company;
}

export async function cachedProfile(ctx: RunContext, url: string): Promise<LinkedInProfile | null> {
  const key = `profile:${url}`;
  const hit = ctx.deps.cache.get<LinkedInProfile | null>(key);
  if (hit !== undefined) return hit;
  const profile = await ctx.deps.lurk!.profile(url, ctx.signal);
  ctx.state.profilesChecked += 1;
  ctx.deps.cache.set(key, profile, 6 * 60 * 60 * 1000);
  return profile;
}

function hostOf(url: string): string {
  return toUrl(url)?.hostname ?? url;
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
