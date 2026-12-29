import type { EngineConfig } from '../config';
import type { LearnedPattern } from '../domain/patterns';
import type { Cache, PageFetcher, PublicDataApi, ResearchModel } from '../providers/types';
import type {
  Candidate,
  Company,
  FoundAddress,
  Page,
  RankedPerson,
  ResearchRequest,
  RunEvent,
  Source,
  StepId,
  StepLine,
} from '../types';

/** Everything the pipeline needs from the outside world. */
export interface EngineDeps {
  config: EngineConfig;
  fetcher: PageFetcher;
  /** Null when no Gemini key is set: the engine still works from the company's own pages. */
  model: ResearchModel | null;
  /** Null when no LurkAPI key is set: profile checks are skipped. */
  lurk: PublicDataApi | null;
  cache: Cache;
  newId?: () => string;
  now?: () => Date;
}

/** The person we're looking for, in single-person searches. */
export interface Target {
  name: string;
  title: string | null;
  linkedinUrl: string | null;
  location: string | null;
}

/** State the steps build up as the run moves along. */
export interface RunState {
  company: Company;
  target: Target | null;
  pages: Page[];
  sources: Source[];
  pagesBlocked: number;
  /** Shortened pages kept for reading names, also stored in the cache. */
  peoplePages: Page[];
  addresses: FoundAddress[];
  learned: LearnedPattern;
  hintAgrees: boolean;
  candidates: Candidate[];
  ranked: RankedPerson[];
  profilesChecked: number;
  movedOn: number;
  usedSavedResearch: boolean;
}

export class StepError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'StepError';
  }
}

export class RunContext {
  readonly warnings: string[] = [];
  readonly state: RunState;

  constructor(
    readonly request: ResearchRequest,
    readonly deps: EngineDeps,
    readonly signal: AbortSignal,
    private readonly emit: (event: RunEvent) => void,
  ) {
    this.state = {
      company: {
        name: '',
        website: null,
        mailDomain: null,
        linkedinUrl: null,
        description: null,
        industry: null,
      },
      target: null,
      pages: [],
      sources: [],
      pagesBlocked: 0,
      peoplePages: [],
      addresses: [],
      learned: { ranked: [], best: null, strength: 'none', evidenceCount: 0 },
      hintAgrees: false,
      candidates: [],
      ranked: [],
      profilesChecked: 0,
      movedOn: 0,
      usedSavedResearch: false,
    };
  }

  /** Show one row on the current step's card. */
  line(step: StepId, line: StepLine): void {
    this.emit({ type: 'step.line', step, line });
  }

  /** Record something the user should know, without stopping the run. */
  warn(message: string): void {
    if (!this.warnings.includes(message)) this.warnings.push(message);
  }

  /** Run a provider call; on failure, warn and carry on with a fallback value. */
  async attempt<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (this.signal.aborted) throw error;
      this.warn(`${label}: ${error instanceof Error ? error.message : String(error)}`);
      return fallback;
    }
  }

  get teamRequest() {
    return this.request.mode === 'team' ? this.request : null;
  }
}

export interface StepOutcome {
  status: 'done' | 'skipped';
  summary: string;
}

export interface Step {
  id: StepId;
  /** A failure in a critical step stops the run; other steps degrade gracefully. */
  critical?: boolean;
  run(ctx: RunContext): Promise<StepOutcome>;
}
