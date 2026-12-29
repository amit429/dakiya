'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useSettings } from '@/features/settings/settings-store';
import { useHydrated } from '@/lib/local-store';
import { relativeDay } from '@/lib/format';
import { pruneHistory, removeResult, useHistory } from './history-store';

const TEAM_TITLE = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function RecentSearches({ limit, manage = false }: { limit?: number; manage?: boolean }) {
  const hydrated = useHydrated();
  const history = useHistory();
  const { retentionDays } = useSettings();

  useEffect(() => {
    if (hydrated) pruneHistory(retentionDays);
  }, [hydrated, retentionDays]);

  if (!hydrated) return null;
  const list = limit ? history.slice(0, limit) : history;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="recent-heading">
      <h2
        id="recent-heading"
        className="m-0 font-mono text-xs font-medium tracking-wide text-muted uppercase"
      >
        {manage ? 'Saved in this browser' : 'Recent'}
      </h2>
      {list.length === 0 ? (
        <p className="m-0 text-muted">
          {manage
            ? 'Nothing yet. Searches you run are kept here, in this browser only.'
            : 'Your searches show up here.'}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col overflow-hidden rounded-2xl border border-line bg-white p-0">
          {list.map((r) => {
            const label =
              r.request.mode === 'team'
                ? TEAM_TITLE(r.request.team)
                : `Person: ${r.request.person}`;
            return (
              <li key={r.id} className="flex items-stretch border-b border-line last:border-0">
                <Link
                  href={`/history/${r.id}`}
                  className="grid flex-1 grid-cols-[1fr_auto] items-center gap-x-6 gap-y-0.5 px-5 py-4 text-ink no-underline hover:bg-sun-soft sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_120px_110px]"
                >
                  <span className="truncate font-semibold">{r.company.name}</span>
                  <span className="truncate text-slate">{label}</span>
                  <span className="text-slate">
                    {r.people.length} {r.people.length === 1 ? 'person' : 'people'}
                  </span>
                  <span className="text-muted">{relativeDay(r.createdAt)}</span>
                </Link>
                {manage && (
                  <button
                    type="button"
                    onClick={() => removeResult(r.id)}
                    aria-label={`Delete the ${r.company.name} search`}
                    className="cursor-pointer px-4 text-muted hover:bg-sun-soft hover:text-danger"
                  >
                    Delete
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {limit && history.length > limit && (
        <Link href="/history" className="font-medium">
          See all {history.length} searches
        </Link>
      )}
    </section>
  );
}
