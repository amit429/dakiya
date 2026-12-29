import {
  STEPS,
  type ResearchRequest,
  type ResearchResult,
  type RunEvent,
  type StepId,
  type StepLine,
} from '@dakiya/engine/types';

export type CardStatus = 'queued' | 'running' | 'done' | 'skipped' | 'failed';

/** What one workflow card shows. Shared by live runs and the landing page sample. */
export interface StepCardState {
  id: StepId;
  name: string;
  short: string;
  status: CardStatus;
  lines: StepLine[];
  summary: string | null;
  ms: number | null;
}

export interface RunState {
  phase: 'idle' | 'connecting' | 'running' | 'done' | 'failed';
  runId: string | null;
  request: ResearchRequest | null;
  startedAt: number | null;
  endedAt: number | null;
  steps: StepCardState[];
  result: ResearchResult | null;
  error: { code: string; message: string } | null;
}

export const emptySteps = (): StepCardState[] =>
  STEPS.map((s) => ({
    id: s.id,
    name: s.name,
    short: s.short,
    status: 'queued',
    lines: [],
    summary: null,
    ms: null,
  }));

export const initialRunState = (): RunState => ({
  phase: 'idle',
  runId: null,
  request: null,
  startedAt: null,
  endedAt: null,
  steps: emptySteps(),
  result: null,
  error: null,
});

export type RunAction =
  | { type: 'connect'; at: number }
  | { type: 'event'; event: RunEvent; at: number }
  | { type: 'fail'; code: string; message: string; at: number }
  | { type: 'reset' };

const MAX_LINES = 40;

const updateStep = (steps: StepCardState[], id: StepId, fn: (s: StepCardState) => StepCardState) =>
  steps.map((s) => (s.id === id ? fn(s) : s));

export function runReducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case 'reset':
      return initialRunState();
    case 'connect':
      return { ...initialRunState(), phase: 'connecting', startedAt: action.at };
    case 'fail':
      return {
        ...state,
        phase: 'failed',
        endedAt: state.endedAt ?? action.at,
        error: { code: action.code, message: action.message },
        steps: state.steps.map((s) => (s.status === 'running' ? { ...s, status: 'failed' } : s)),
      };
    case 'event':
      return applyEvent(state, action.event, action.at);
  }
}

function applyEvent(state: RunState, event: RunEvent, at: number): RunState {
  switch (event.type) {
    case 'run.started':
      return { ...state, phase: 'running', runId: event.runId, request: event.request };
    case 'step.started':
      return {
        ...state,
        phase: 'running',
        steps: updateStep(state.steps, event.step, (s) => ({ ...s, status: 'running', lines: [] })),
      };
    case 'step.line':
      return {
        ...state,
        steps: updateStep(state.steps, event.step, (s) =>
          s.lines.length >= MAX_LINES ? s : { ...s, lines: [...s.lines, event.line] },
        ),
      };
    case 'step.finished':
      return {
        ...state,
        steps: updateStep(state.steps, event.step, (s) => ({
          ...s,
          status: event.status,
          summary: event.summary,
          ms: event.ms,
        })),
      };
    case 'run.finished':
      return { ...state, phase: 'done', endedAt: at, result: event.result };
    case 'run.failed':
      return runReducer(state, { type: 'fail', code: event.code, message: event.message, at });
  }
}

/** Index of the step to keep in view: the one running, else the last one that moved. */
export function activeStepIndex(steps: StepCardState[]): number {
  const running = steps.findIndex((s) => s.status === 'running');
  if (running >= 0) return running;
  for (let i = steps.length - 1; i >= 0; i--) if (steps[i]!.status !== 'queued') return i;
  return -1;
}
