import { z } from 'zod';
import type { PatternId } from './domain/patterns'; // type only: keeps this file browser-safe

// ---------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------

export const TEAMS = [
  'engineering',
  'product',
  'design',
  'data',
  'sales',
  'marketing',
  'recruiting',
] as const;
export const SENIORITIES = ['leaders', 'senior', 'any'] as const;
export const GOALS = ['job', 'hiring', 'selling', 'other'] as const;

export const TeamSchema = z.enum(TEAMS);
export const SenioritySchema = z.enum(SENIORITIES);
export const GoalSchema = z.enum(GOALS);

export type Team = z.infer<typeof TeamSchema>;
export type Seniority = z.infer<typeof SenioritySchema>;
export type Goal = z.infer<typeof GoalSchema>;

const domainList = z.array(z.string().trim().toLowerCase().max(253)).max(100).default([]);

export const TeamRequestSchema = z.object({
  mode: z.literal('team'),
  /** Company name, website or LinkedIn company link. */
  company: z.string().trim().min(2).max(200),
  team: TeamSchema,
  seniority: SenioritySchema.default('leaders'),
  region: z.string().trim().max(60).optional(),
  goal: GoalSchema.default('other'),
  limit: z.number().int().min(1).max(10).default(10),
  skipDomains: domainList,
});

export const PersonRequestSchema = z.object({
  mode: z.literal('person'),
  /** A full name or a LinkedIn profile link. */
  person: z.string().trim().min(2).max(300),
  /** Company name or website. Optional when a LinkedIn link shows it. */
  company: z.string().trim().max(200).optional(),
  goal: GoalSchema.default('other'),
  skipDomains: domainList,
});

export const ResearchRequestSchema = z.discriminatedUnion('mode', [
  TeamRequestSchema,
  PersonRequestSchema,
]);

export type ResearchRequest = z.infer<typeof ResearchRequestSchema>;
export type ResearchRequestInput = z.input<typeof ResearchRequestSchema>;
export type TeamRequest = z.infer<typeof TeamRequestSchema>;
export type PersonRequest = z.infer<typeof PersonRequestSchema>;

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

export interface Company {
  name: string;
  website: string | null;
  /** Domain used in work addresses, e.g. "acme.example". */
  mailDomain: string | null;
  linkedinUrl: string | null;
  description: string | null;
  industry: string | null;
}

export interface Page {
  url: string;
  title: string;
  text: string;
  via: 'direct' | 'lurkapi';
  kind: 'html' | 'pdf' | 'text';
}

export interface Source {
  url: string;
  title: string;
  via: Page['via'];
  /** Personal addresses found on this page. */
  emails: number;
}

export interface FoundAddress {
  email: string;
  kind: 'personal' | 'shared';
  /** Owner's name, when the page made it clear. */
  name: string | null;
  sourceUrl: string;
  sourceTitle: string;
  snippet: string;
}

export interface PatternSummary {
  id: PatternId;
  example: string;
  votes: number;
  share: number;
}

export interface EmailHabit {
  best: PatternSummary | null;
  ranked: PatternSummary[];
  strength: 'strong' | 'weak' | 'none';
  /** True when a third-party page stating the format agreed. */
  hintAgrees: boolean;
}

export type Employment = 'confirmed' | 'moved' | 'unknown';

/** 4 published, 3 very likely, 2 likely, 1 guess. */
export type Confidence = 1 | 2 | 3 | 4;

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  4: 'Published',
  3: 'Very likely',
  2: 'Likely',
  1: 'Guess',
};

export interface Candidate {
  name: string;
  title: string | null;
  linkedinUrl: string | null;
  location: string | null;
  sourceUrls: string[];
  /** Where we first heard of them. */
  origin: 'search' | 'pages' | 'address' | 'input';
  employment: Employment;
}

export interface RankedPerson extends Candidate {
  rank: number;
  score: number;
  email: {
    primary: string | null;
    alternates: string[];
    confidence: Confidence;
    label: string;
  };
  why: {
    email: string;
    person: string;
  };
}

export interface ResearchStats {
  pagesRead: number;
  pagesBlocked: number;
  addressesFound: number;
  candidates: number;
  movedOn: number;
  profilesChecked: number;
  lurkCredits: number;
  durationMs: number;
}

export interface ResearchResult {
  id: string;
  createdAt: string;
  request: ResearchRequest;
  company: Company;
  habit: EmailHabit;
  addresses: FoundAddress[];
  sources: Source[];
  people: RankedPerson[];
  stats: ResearchStats;
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Live events, streamed to the UI while a search runs
// ---------------------------------------------------------------------------

export const STEPS = [
  { id: 'input', name: 'Input', short: 'In' },
  { id: 'discover', name: 'Discover', short: 'Find' },
  { id: 'read', name: 'Read pages', short: 'Read' },
  { id: 'pull', name: 'Pull addresses', short: 'Pull' },
  { id: 'habit', name: 'Learn the habit', short: 'Habit' },
  { id: 'team', name: 'Find the team', short: 'Team' },
  { id: 'check', name: 'Check who stayed', short: 'Check' },
  { id: 'rank', name: 'Rank', short: 'Rank' },
  { id: 'compose', name: 'Ten emails', short: 'Out' },
] as const;

export type StepId = (typeof STEPS)[number]['id'];

/** One row on a step card. */
export interface StepLine {
  key?: string;
  value: string;
  tag?: string;
  tone?: 'ok' | 'warn' | 'hit' | 'dim' | 'strike' | 'mark';
  /** 0–100, drawn as a bar under the row. */
  bar?: number;
  initials?: string;
  confidence?: Confidence;
}

export type StepStatus = 'done' | 'skipped' | 'failed';

export type RunEvent =
  | { type: 'run.started'; runId: string; at: string; request: ResearchRequest }
  | { type: 'step.started'; step: StepId; at: string }
  | { type: 'step.line'; step: StepId; line: StepLine }
  | { type: 'step.finished'; step: StepId; status: StepStatus; summary: string; ms: number }
  | { type: 'run.finished'; result: ResearchResult }
  | { type: 'run.failed'; code: string; message: string };
