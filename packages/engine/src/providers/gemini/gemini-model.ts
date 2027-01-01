import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { Page, Team } from '../../types';
import type {
  CompanyFacts,
  EmployerLead,
  FormatHint,
  PageLead,
  PeopleQuery,
  PersonLead,
  ResearchModel,
} from '../types';
import { parseModelJson } from './json';
import * as prompts from './prompts';

const str = z
  .string()
  .trim()
  .min(1)
  .nullish()
  .transform((v) => v ?? null);
const url = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v && /^https?:\/\//i.test(v) ? v : null));

const CompanySchema = z.object({
  name: z.string().trim().min(1),
  website: url,
  linkedinUrl: url,
  description: str,
});
const PagesSchema = z.object({
  pages: z.array(z.object({ url: z.string(), why: z.string().default('') })).default([]),
});
const PersonSchema = z.object({
  name: z.string().trim().min(2),
  title: str,
  linkedinUrl: url,
  location: str,
  sourceUrl: url,
});
/** Keep every well-formed person and drop the rest, rather than failing the whole reply. */
const PeopleSchema = z
  .object({ people: z.array(z.unknown()).default([]) })
  .transform(({ people }) =>
    people.flatMap((p) => {
      const parsed = PersonSchema.safeParse(p);
      return parsed.success ? [parsed.data] : [];
    }),
  );
const EmployerSchema = z.object({
  ambiguous: z.boolean().nullish(),
  name: str,
  company: str,
  companyWebsite: url,
  title: str,
  linkedinUrl: url,
  location: str,
  sourceUrl: url,
});
const HintSchema = z.object({
  format: str,
  share: z.number().min(0).max(100).nullish(),
  sourceUrl: url,
});

export interface GeminiOptions {
  apiKey: string;
  model: string;
}

/** The research model, backed by Gemini with Google Search grounding. */
export class GeminiResearchModel implements ResearchModel {
  private readonly ai: GoogleGenAI;

  constructor(private readonly options: GeminiOptions) {
    this.ai = new GoogleGenAI({ apiKey: options.apiKey });
  }

  async findCompany(query: string, signal: AbortSignal): Promise<CompanyFacts | null> {
    return this.ask(prompts.companyPrompt(query), CompanySchema, { search: true, signal });
  }

  async findPages(
    company: string,
    domain: string,
    team: Team | null,
    signal: AbortSignal,
  ): Promise<PageLead[]> {
    const out = await this.ask(prompts.pagesPrompt(company, domain, team), PagesSchema, {
      search: true,
      signal,
    });
    return out?.pages ?? [];
  }

  async findPeople(query: PeopleQuery, signal: AbortSignal): Promise<PersonLead[]> {
    return (
      (await this.ask(prompts.peoplePrompt(query), PeopleSchema, { search: true, signal })) ?? []
    );
  }

  async findPerson(name: string, company: string, signal: AbortSignal): Promise<PersonLead | null> {
    return this.ask(prompts.personPrompt(name, company), PersonSchema, { search: true, signal });
  }

  async findEmployer(name: string, signal: AbortSignal): Promise<EmployerLead | null> {
    const out = await this.ask(prompts.employerPrompt(name), EmployerSchema, {
      search: true,
      signal,
    });
    if (!out || out.ambiguous || !out.company) return null;
    return {
      name: out.name ?? name,
      company: out.company,
      companyWebsite: out.companyWebsite,
      title: out.title,
      linkedinUrl: out.linkedinUrl,
      location: out.location,
      sourceUrl: out.sourceUrl,
    };
  }

  async readPeople(
    company: string,
    team: Team | null,
    pages: Page[],
    signal: AbortSignal,
  ): Promise<PersonLead[]> {
    if (pages.length === 0) return [];
    const out = await this.ask(prompts.readPeoplePrompt(company, team, pages), PeopleSchema, {
      search: false,
      signal,
    });
    return out ?? [];
  }

  async findFormatHint(
    company: string,
    domain: string,
    signal: AbortSignal,
  ): Promise<FormatHint | null> {
    const out = await this.ask(prompts.formatHintPrompt(company, domain), HintSchema, {
      search: true,
      signal,
    });
    return out?.format
      ? { format: out.format, share: out.share ?? null, sourceUrl: out.sourceUrl }
      : null;
  }

  /**
   * One model call. With search on, the reply is grounded in Google results and parsed leniently;
   * without it, JSON mode is used. Returns null when the reply doesn't match the schema.
   */
  private async ask<T>(
    prompt: string,
    schema: z.ZodType<T, unknown>,
    opts: { search: boolean; signal: AbortSignal },
  ): Promise<T | null> {
    const response = await this.ai.models.generateContent({
      model: this.options.model,
      contents: prompt,
      config: {
        systemInstruction: prompts.SYSTEM_PROMPT,
        temperature: 0.2,
        abortSignal: opts.signal,
        ...(opts.search
          ? { tools: [{ googleSearch: {} }] }
          : { responseMimeType: 'application/json' }),
      },
    });
    return parseModelJson(response.text, schema);
  }
}
