'use client';

import { useMemo, useState } from 'react';
import type { ResearchResult } from '@dakiya/engine/types';
import { Button } from '@/components/ui/button';
import { ConfidenceLegend } from '@/components/ui/signal-bars';
import { useSettings } from '@/features/settings/settings-store';
import { copyText, downloadFile, peopleToCsv, resultFileName } from '@/lib/export';
import { describeRequest } from '@/lib/format';
import { cn } from '@/lib/cn';
import { CompanyEvidence } from './company-evidence';
import { PeopleTable, personKey } from './people-table';
import { PersonPanel } from './person-panel';

type Tab = 'people' | 'company';

export function ResultsView({ result }: { result: ResearchResult }) {
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>('people');

  const people = useMemo(
    () => result.people.filter((p) => settings.showGuesses || p.email.confidence > 1),
    [result.people, settings.showGuesses],
  );
  const hidden = result.people.length - people.length;

  const [picked, setPicked] = useState<Set<string>>(() => new Set(result.people.map(personKey)));
  const [selected, setSelected] = useState<string | null>(people[0] ? personKey(people[0]) : null);
  const [copied, setCopied] = useState(false);

  const chosen = people.filter((p) => picked.has(personKey(p)));
  const current = people.find((p) => personKey(p) === selected) ?? people[0] ?? null;

  const copyAll = async () => {
    const lines = chosen
      .filter((p) => p.email.primary)
      .map((p) => (settings.copyWithNames ? `${p.name} <${p.email.primary}>` : p.email.primary!));
    if (lines.length && (await copyText(lines.join('\n')))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const title = describeRequest(result.request, result.company.name, people.length);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-3xl flex-col gap-2">
          <h1 className="m-0 text-[clamp(30px,4.4vw,56px)] leading-[1.02] font-bold tracking-[-0.05em]">
            {title}
          </h1>
          {result.habit.best && (
            <p className="m-0 text-lg text-slate">
              Most {result.company.name} addresses look like{' '}
              <mark className="bg-sun px-1 font-mono text-base">{result.habit.best.example}</mark>
            </p>
          )}
        </div>
        {tab === 'people' && people.length > 0 && (
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="outline"
              onClick={() =>
                downloadFile(
                  resultFileName(result, 'csv'),
                  peopleToCsv(chosen),
                  'text/csv;charset=utf-8',
                )
              }
              disabled={!chosen.length}
            >
              Export CSV
            </Button>
            <Button onClick={copyAll} disabled={!chosen.length}>
              {copied
                ? 'Copied'
                : `Copy ${chosen.length} ${chosen.length === 1 ? 'email' : 'emails'}`}
            </Button>
          </div>
        )}
      </div>

      <div role="tablist" aria-label="Result views" className="flex gap-2 border-b border-line">
        {(
          [
            ['people', 'People'],
            ['company', 'Email habit and proof'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              '-mb-px cursor-pointer border-b-[3px] px-1 pt-2 pb-3 text-[15px]',
              tab === id
                ? 'border-ink font-semibold'
                : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'people' ? (
        people.length ? (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="flex min-w-0 flex-col gap-4">
              <PeopleTable
                people={people}
                picked={picked}
                selected={current ? personKey(current) : null}
                onPick={(key, on) =>
                  setPicked((s) => {
                    const next = new Set(s);
                    if (on) next.add(key);
                    else next.delete(key);
                    return next;
                  })
                }
                onSelect={setSelected}
              />
              {hidden > 0 && (
                <p className="m-0 text-sm text-muted">
                  {hidden} {hidden === 1 ? 'guess is' : 'guesses are'} hidden. You can show them in
                  Settings.
                </p>
              )}
            </div>
            {current && (
              <PersonPanel
                key={personKey(current)}
                person={current}
                showBackups={settings.showBackups}
              />
            )}
          </div>
        ) : (
          <EmptyPeople result={result} />
        )
      ) : (
        <CompanyEvidence result={result} />
      )}

      <div className="flex flex-col gap-4 border-t border-line pt-6">
        <ConfidenceLegend />
        <p className="m-0 text-sm text-muted">
          These are the most probable addresses, built from public evidence. They are not
          mailbox-checked, so keep the backups handy.
        </p>
        {result.warnings.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-amber">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function EmptyPeople({ result }: { result: ResearchResult }) {
  return (
    <div className="rounded-lg border border-dashed border-ink p-8">
      <h2 className="m-0 mb-2 text-xl font-bold">Nobody worth writing to turned up.</h2>
      <p className="m-0 max-w-xl text-slate">
        We read {result.stats.pagesRead} pages from {result.company.name} but couldn&apos;t find
        enough named people. Try a broader team or any seniority, or use the website address instead
        of the name.
      </p>
    </div>
  );
}
