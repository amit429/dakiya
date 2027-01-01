'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { formatClock, RunBar, RunBoard } from '@/components/run/run-board';
import { ResultsView } from '@/components/results/results-view';
import { Button, LinkButton } from '@/components/ui/button';
import { settingsStore } from '@/features/settings/settings-store';
import { subjectOf, TEAM_PEOPLE } from '@/lib/format';
import { activeStepIndex } from './run-state';
import { paramsToQuery, toRequest, type SearchQuery } from './request-params';
import { useResearchStream } from './use-research-stream';

const ERROR_HELP: Record<string, string> = {
  company_not_found: 'Try the website address, like acme.com, instead of the name.',
  need_company: 'Use Change search to add the company, like acme.com.',
  blocked: 'This company asked not to be researched.',
  skipped: 'It is on your skip list. You can change that in Settings.',
  rate_limited: 'Searches are limited per hour so the free service stays up for everyone.',
  timeout: 'Big companies can take a while. Try a narrower team.',
};

function headline(q: SearchQuery) {
  return q.mode === 'team'
    ? `Researching ${q.company}'s ${TEAM_PEOPLE[q.team]}`
    : `Looking for ${q.person}`;
}

export function LiveResearch() {
  const params = useSearchParams();
  const key = params.toString();
  const query = useMemo(() => paramsToQuery(new URLSearchParams(key)), [key]);
  const { state, start, stop } = useResearchStream();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (query) void start(toRequest(query, settingsStore.get()));
  }, [query, start]);

  const running = state.phase === 'connecting' || state.phase === 'running';
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [running]);

  if (!query) {
    return (
      <div className="flex flex-col items-start gap-6">
        <h1 className="m-0 text-4xl font-bold tracking-[-0.04em]">Nothing to research yet.</h1>
        <LinkButton href="/search" size="lg">
          Start a search
        </LinkButton>
      </div>
    );
  }

  const elapsed = state.startedAt ? (state.endedAt ?? now) - state.startedAt : 0;
  const active = activeStepIndex(state.steps);
  const found = state.result?.people.length ?? 0;
  const status =
    state.phase === 'done'
      ? `done, ${found} ${found === 1 ? 'email' : 'emails'}`
      : state.phase === 'failed'
        ? 'stopped'
        : state.phase === 'connecting'
          ? 'connecting'
          : active >= 0
            ? `step ${active + 1} of ${state.steps.length}`
            : 'starting';

  return (
    <div className="flex flex-col gap-10">
      {state.phase !== 'done' && (
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="m-0 text-[clamp(30px,4.4vw,56px)] leading-[1.02] font-bold tracking-[-0.05em]">
              {headline(query)}
            </h1>
            <p className="m-0 text-lg text-slate" aria-live="polite">
              {running
                ? 'Reading public pages. This usually takes a minute or two.'
                : state.error?.message}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {running ? (
              <Button variant="outline" onClick={stop}>
                Stop
              </Button>
            ) : (
              <>
                <LinkButton href="/search" variant="outline">
                  Change search
                </LinkButton>
                <Button onClick={() => void start(toRequest(query, settingsStore.get()))}>
                  Try again
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {state.phase === 'failed' && state.error && ERROR_HELP[state.error.code] && (
        <p
          role="alert"
          className="m-0 -mt-6 rounded-md border-l-4 border-amber bg-sun-soft px-4 py-3"
        >
          {ERROR_HELP[state.error.code]}
        </p>
      )}

      {state.result ? (
        <>
          <ResultsView result={state.result} />
          <details className="group">
            <summary className="cursor-pointer font-semibold">
              How this search ran ({formatClock(elapsed)})
            </summary>
            <div className="mt-6 flex flex-col gap-6">
              <RunBoard steps={state.steps} />
            </div>
          </details>
        </>
      ) : (
        <div className="flex flex-col gap-7">
          <RunBar
            id={state.runId ? `run_${state.runId.slice(0, 4)}` : 'run'}
            subject={subjectOf(query)}
            status={status}
            clock={formatClock(elapsed)}
            tone={running ? 'running' : state.phase === 'failed' ? 'failed' : 'idle'}
          />
          <RunBoard steps={state.steps} />
        </div>
      )}
    </div>
  );
}
