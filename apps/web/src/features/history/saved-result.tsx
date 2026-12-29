'use client';

import { useRouter } from 'next/navigation';
import { ResultsView } from '@/components/results/results-view';
import { Button, LinkButton } from '@/components/ui/button';
import { queryToParams } from '@/features/research/request-params';
import { useHydrated } from '@/lib/local-store';
import { relativeDay } from '@/lib/format';
import { removeResult, useHistory } from './history-store';

export function SavedResult({ id }: { id: string }) {
  const hydrated = useHydrated();
  const history = useHistory();
  const router = useRouter();
  if (!hydrated) return null;

  const result = history.find((r) => r.id === id);
  if (!result) {
    return (
      <div className="flex flex-col items-start gap-6">
        <h1 className="m-0 text-4xl font-bold tracking-[-0.04em]">
          This search isn&apos;t saved here.
        </h1>
        <p className="m-0 text-lg text-slate">
          Searches live in the browser that ran them, and old ones are cleared after a while.
        </p>
        <LinkButton href="/search" size="lg">
          Start a new search
        </LinkButton>
      </div>
    );
  }

  const r = result.request;
  const again = queryToParams(
    r.mode === 'team'
      ? {
          mode: 'team',
          company: r.company,
          team: r.team,
          seniority: r.seniority,
          region: r.region ?? '',
        }
      : { mode: 'person', person: r.person, company: r.company ?? '' },
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-sm text-muted">
          Saved {relativeDay(result.createdAt).toLowerCase()} ·{' '}
          {new Date(result.createdAt).toLocaleString('en', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </span>
        <span className="flex gap-2.5">
          <LinkButton href={`/research?${again}`} variant="outline">
            Run it again
          </LinkButton>
          <Button
            variant="outline"
            onClick={() => {
              removeResult(result.id);
              router.push('/history');
            }}
          >
            Delete
          </Button>
        </span>
      </div>
      <ResultsView result={result} />
    </div>
  );
}
