'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { SENIORITIES, TEAMS, type Seniority, type Team } from '@dakiya/engine/types';
import { Button } from '@/components/ui/button';
import { useSettings, type Settings } from '@/features/settings/settings-store';
import { REGION_OPTIONS, SENIORITY_LABELS } from '@/lib/format';
import { useHydrated } from '@/lib/local-store';
import { cn } from '@/lib/cn';
import { queryToParams } from './request-params';

const sentence =
  'flex flex-wrap items-baseline gap-x-[0.26em] gap-y-3.5 text-[clamp(32px,5.2vw,68px)] leading-[1.12] font-semibold tracking-[-0.05em]';
const chip =
  'h-[1.24em] max-w-full cursor-pointer rounded border-0 bg-sun px-[0.1em] text-ink [field-sizing:content] [font:inherit] [letter-spacing:inherit]';
const blank =
  'h-[1.24em] min-w-0 rounded-none border-0 border-b-[3px] border-ink bg-transparent p-0 text-ink placeholder:text-[#8A958F] [font:inherit] [letter-spacing:inherit]';

/** Starts from the person's usual search; remounts once their settings have loaded. */
export function SearchForm() {
  const settings = useSettings();
  const hydrated = useHydrated();
  return <SearchFormFields key={hydrated ? 'saved' : 'default'} defaults={settings} />;
}

function SearchFormFields({ defaults }: { defaults: Settings }) {
  const router = useRouter();
  const [mode, setMode] = useState<'team' | 'person'>('team');
  const [company, setCompany] = useState('');
  const [person, setPerson] = useState('');
  const [team, setTeam] = useState<Team>(defaults.team);
  const [seniority, setSeniority] = useState<Seniority>(defaults.seniority);
  const [region, setRegion] = useState(defaults.region);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'team' && company.trim().length < 2) {
      setError('Add a company name or website.');
      return;
    }
    if (mode === 'person' && person.trim().length < 2) {
      setError('Add a name or a LinkedIn link.');
      return;
    }
    const q =
      mode === 'team'
        ? { mode, company: company.trim(), team, seniority, region }
        : { mode, person: person.trim(), company: company.trim() };
    router.push(`/research?${queryToParams(q)}`);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-11" noValidate>
      {mode === 'team' ? (
        <fieldset className="m-0 border-0 p-0">
          <legend className="sr-only">Find people at a company</legend>
          <div className={sentence}>
            <span>Find ten</span>
            <select
              aria-label="Team"
              value={team}
              onChange={(e) => setTeam(e.target.value as Team)}
              className={chip}
            >
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <span>people at</span>
            <input
              aria-label="Company name or website"
              value={company}
              onChange={(e) => {
                setCompany(e.target.value);
                setError(null);
              }}
              placeholder="company.com"
              autoComplete="off"
              spellCheck={false}
              className={cn(blank, 'max-w-[9em] flex-[1_1_7em]')}
            />
            <span>with</span>
            <select
              aria-label="Seniority"
              value={seniority}
              onChange={(e) => setSeniority(e.target.value as Seniority)}
              className={chip}
            >
              {SENIORITIES.map((s) => (
                <option key={s} value={s}>
                  {SENIORITY_LABELS[s]}
                </option>
              ))}
            </select>
            <span>based</span>
            <select
              aria-label="Location"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className={chip}
            >
              {REGION_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
      ) : (
        <fieldset className="m-0 border-0 p-0">
          <legend className="sr-only">Find one person</legend>
          <div className={sentence}>
            <span>Find</span>
            <input
              aria-label="Full name or LinkedIn link"
              value={person}
              onChange={(e) => {
                setPerson(e.target.value);
                setError(null);
              }}
              placeholder="name or LinkedIn link"
              autoComplete="off"
              spellCheck={false}
              className={cn(blank, 'flex-[1_1_8em]')}
            />
            <span>who works at</span>
            <input
              aria-label="Company (optional)"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="company"
              autoComplete="off"
              spellCheck={false}
              className={cn(blank, 'flex-[1_1_6em]')}
            />
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg">
          Start research
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="font-medium"
          onClick={() => {
            setMode((m) => (m === 'team' ? 'person' : 'team'));
            setError(null);
          }}
        >
          {mode === 'team' ? 'Find one person instead' : 'Find a team instead'}
        </Button>
        {error && (
          <p role="alert" className="m-0 font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
