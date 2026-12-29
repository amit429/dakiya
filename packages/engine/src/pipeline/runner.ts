import { randomUUID } from 'node:crypto';
import { parseName } from '../domain/names';
import { renderEmail, type PatternId } from '../domain/patterns';
import {
  ResearchRequestSchema,
  type ResearchRequestInput,
  type ResearchResult,
  type RunEvent,
  type StepId,
} from '../types';
import { RunContext, StepError, type EngineDeps, type Step } from './context';
import { checkStep } from './steps/check';
import { composeStep } from './steps/compose';
import { discoverStep } from './steps/discover';
import { habitStep } from './steps/habit';
import { inputStep } from './steps/input';
import { pullStep } from './steps/pull';
import { rankStep } from './steps/rank';
import { readStep } from './steps/read';
import { teamStep } from './steps/team';

/** The steps in order. Each one matches a card in the UI. */
export const PIPELINE: Step[] = [
  inputStep,
  discoverStep,
  readStep,
  pullStep,
  habitStep,
  teamStep,
  checkStep,
  rankStep,
  composeStep,
];

export class ResearchError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly step?: StepId,
  ) {
    super(message);
    this.name = 'ResearchError';
  }
}

export interface RunOptions {
  onEvent?: (event: RunEvent) => void;
  /** Abort to cancel, for example when the browser disconnects. */
  signal?: AbortSignal;
}

/**
 * Run one search from start to finish, streaming progress through onEvent.
 * Resolves with the result, or rejects with a ResearchError.
 */
export async function runResearch(
  input: ResearchRequestInput,
  deps: EngineDeps,
  options: RunOptions = {},
): Promise<ResearchResult> {
  const emit = options.onEvent ?? (() => {});
  const parsed = ResearchRequestSchema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'request'}: ${i.message}`)
      .join('; ');
    emit({ type: 'run.failed', code: 'invalid_request', message });
    throw new ResearchError('invalid_request', message);
  }

  const request = parsed.data;
  const now = deps.now ?? (() => new Date());
  const runId = deps.newId?.() ?? randomUUID();
  const startedAt = now();
  const timeout = AbortSignal.timeout(deps.config.research.timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const ctx = new RunContext(request, deps, signal, emit);
  const creditsBefore = deps.lurk?.creditsUsed ?? 0;

  emit({ type: 'run.started', runId, at: startedAt.toISOString(), request });

  for (const step of PIPELINE) {
    if (signal.aborted) return fail(emit, abortError(options.signal, step.id));
    const t0 = Date.now();
    emit({ type: 'step.started', step: step.id, at: now().toISOString() });
    try {
      const outcome = await step.run(ctx);
      emit({
        type: 'step.finished',
        step: step.id,
        status: outcome.status,
        summary: outcome.summary,
        ms: Date.now() - t0,
      });
    } catch (error) {
      if (signal.aborted) return fail(emit, abortError(options.signal, step.id));
      const known = error instanceof StepError;
      if (step.critical || known) {
        emit({
          type: 'step.finished',
          step: step.id,
          status: 'failed',
          summary: 'stopped',
          ms: Date.now() - t0,
        });
        const code = known ? error.code : 'step_failed';
        const message = known ? error.message : `The ${step.id} step failed: ${describe(error)}`;
        return fail(emit, new ResearchError(code, message, step.id));
      }
      ctx.warn(`The ${step.id} step had a problem: ${describe(error)}`);
      emit({
        type: 'step.finished',
        step: step.id,
        status: 'failed',
        summary: 'skipped after an error',
        ms: Date.now() - t0,
      });
    }
  }

  const { state } = ctx;
  const result: ResearchResult = {
    id: runId,
    createdAt: startedAt.toISOString(),
    request,
    company: state.company,
    habit: {
      best: state.learned.best ? summarize(state.learned.best, state.company.mailDomain) : null,
      ranked: state.learned.ranked.map((p) => summarize(p, state.company.mailDomain)),
      strength: state.learned.strength,
      hintAgrees: state.hintAgrees,
    },
    addresses: state.addresses,
    sources: state.sources,
    people: state.ranked,
    stats: {
      pagesRead: state.pages.length,
      pagesBlocked: state.pagesBlocked,
      addressesFound: state.addresses.length,
      candidates: state.candidates.length,
      movedOn: state.movedOn,
      profilesChecked: state.profilesChecked,
      lurkCredits: (deps.lurk?.creditsUsed ?? 0) - creditsBefore,
      durationMs: now().getTime() - startedAt.getTime(),
    },
    warnings: ctx.warnings,
  };
  emit({ type: 'run.finished', result });
  return result;
}

const EXAMPLE = parseName('Ava Example')!;

function summarize(p: { id: PatternId; votes: number; share: number }, domain: string | null) {
  return {
    id: p.id,
    example: renderEmail(p.id, EXAMPLE, domain ?? 'company.com') ?? p.id,
    votes: p.votes,
    share: p.share,
  };
}

function fail(emit: (e: RunEvent) => void, error: ResearchError): never {
  emit({ type: 'run.failed', code: error.code, message: error.message });
  throw error;
}

function abortError(external: AbortSignal | undefined, step: StepId): ResearchError {
  return external?.aborted
    ? new ResearchError('cancelled', 'The search was stopped.', step)
    : new ResearchError(
        'timeout',
        'The search took too long and was stopped. Try again in a minute.',
        step,
      );
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
