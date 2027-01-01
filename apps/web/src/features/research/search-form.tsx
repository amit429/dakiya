'use client';

import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { TEAMS, type Seniority, type Team } from '@dakiya/engine/types';
import { ChoiceGroup } from '@/components/ui/choice-group';
import {
  ArrowRightIcon,
  BuildingIcon,
  ChevronIcon,
  CloseIcon,
  GlobeIcon,
  LinkIcon,
  PersonIcon,
  PinIcon,
} from '@/components/ui/icons';
import { useSettings, type Settings } from '@/features/settings/settings-store';
import { REGION_OPTIONS } from '@/lib/format';
import { useHydrated } from '@/lib/local-store';
import { queryToParams } from './request-params';

type Mode = 'team' | 'person';

const TEAM_LABELS: Record<Team, string> = {
  engineering: 'Engineering',
  product: 'Product',
  design: 'Design',
  data: 'Data',
  sales: 'Sales',
  marketing: 'Marketing',
  recruiting: 'Recruiting',
};

const LEVELS = [
  { value: 'leaders', label: 'Leaders' },
  { value: 'senior', label: 'Senior' },
  { value: 'any', label: 'Any level' },
] as const;

const PROFILE_LINK = /linkedin\.com\/in\/[^/?#\s]+/i;

/** What the person typed, as far as we can tell before searching. */
function readCompany(v: string): { label: string; icon: ReactNode } | null {
  const s = v.trim();
  if (s.length < 2) return null;
  if (/linkedin\.com\/company\//i.test(s))
    return { label: 'LinkedIn page', icon: <LinkIcon size={14} /> };
  if (/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/.*)?$/i.test(s))
    return { label: 'Website', icon: <GlobeIcon size={14} /> };
  return { label: 'Company name', icon: <BuildingIcon size={14} /> };
}

function readPerson(v: string): { label: string; icon: ReactNode } | null {
  const s = v.trim();
  if (s.length < 2) return null;
  if (PROFILE_LINK.test(s)) return { label: 'LinkedIn profile', icon: <LinkIcon size={14} /> };
  return { label: 'Name', icon: <PersonIcon size={14} /> };
}

/**
 * Starts from the person's usual search; remounts once their settings have loaded.
 * canFindEmployer: the server can look up where a named person works, so the company is optional.
 */
export function SearchForm({ canFindEmployer }: { canFindEmployer: boolean }) {
  const settings = useSettings();
  const hydrated = useHydrated();
  return (
    <SearchFormFields
      key={hydrated ? 'saved' : 'default'}
      defaults={settings}
      canFindEmployer={canFindEmployer}
    />
  );
}

function SearchFormFields({
  defaults,
  canFindEmployer,
}: {
  defaults: Settings;
  canFindEmployer: boolean;
}) {
  const router = useRouter();
  const errorId = useId();
  const mainInput = useRef<HTMLInputElement>(null);
  const companyInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>('team');
  const [company, setCompany] = useState('');
  const [person, setPerson] = useState('');
  const [team, setTeam] = useState<Team>(defaults.team);
  const [seniority, setSeniority] = useState<Seniority>(defaults.seniority);
  const [region, setRegion] = useState(defaults.region);
  const [error, setError] = useState<string | null>(null);

  const isProfileLink = PROFILE_LINK.test(person);
  const needsCompany = mode === 'person' && !isProfileLink && !canFindEmployer;
  const main = mode === 'team' ? company : person;
  const setMain = mode === 'team' ? setCompany : setPerson;
  const detected = mode === 'team' ? readCompany(company) : readPerson(person);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    requestAnimationFrame(() => mainInput.current?.focus());
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (main.trim().length < 2) {
      setError(
        mode === 'team' ? 'Add a company name or website.' : 'Add a name or a LinkedIn link.',
      );
      mainInput.current?.focus();
      return;
    }
    if (needsCompany && company.trim().length < 2) {
      setError('Add the company they work at, or paste their LinkedIn profile.');
      companyInput.current?.focus();
      return;
    }
    const q =
      mode === 'team'
        ? { mode, company: company.trim(), team, seniority, region }
        : { mode, person: person.trim(), company: isProfileLink ? '' : company.trim() };
    router.push(`/research?${queryToParams(q)}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-8">
      <div className="flex flex-col items-start gap-3">
        <h1 className="m-0 text-[clamp(34px,5vw,56px)] leading-[1.02] font-bold tracking-[-0.05em]">
          Who do you want to reach?
        </h1>
        <p className="m-0 text-lg text-slate">
          {mode === 'team'
            ? 'Name a company. We find the ten best people on a team and their most likely work emails.'
            : 'Paste a LinkedIn profile or type a name. We find their most likely work email.'}
        </p>
      </div>

      <form
        onSubmit={submit}
        noValidate
        className="rounded-[20px] border border-line bg-white p-2 shadow-[0_1px_2px_rgba(11,15,13,.04),0_12px_40px_-12px_rgba(11,15,13,.18)] transition-shadow focus-within:border-ink focus-within:shadow-[0_0_0_4px_rgba(255,225,74,.55),0_12px_40px_-12px_rgba(11,15,13,.22)]"
      >
        <div className="px-2 pt-2">
          <ChoiceGroup
            label="What to find"
            variant="segmented"
            value={mode}
            onChange={switchMode}
            options={[
              {
                value: 'team',
                label: (
                  <>
                    <BuildingIcon size={16} /> <span className="sm:hidden">Team</span>
                    <span className="hidden sm:inline">Team at a company</span>
                  </>
                ),
              },
              {
                value: 'person',
                label: (
                  <>
                    <PersonIcon size={16} /> One person
                  </>
                ),
              },
            ]}
          />
        </div>

        <div className="flex items-center gap-3 px-3 pt-5 pb-4 sm:px-4">
          <span className="hidden size-11 flex-none items-center justify-center rounded-xl bg-sun text-ink sm:flex">
            {mode === 'team' ? <BuildingIcon size={22} /> : <PersonIcon size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <label htmlFor="main-input" className="sr-only">
              {mode === 'team'
                ? 'Company website, name or LinkedIn page'
                : 'Full name or LinkedIn profile link'}
            </label>
            <input
              id="main-input"
              ref={mainInput}
              value={main}
              onChange={(e) => {
                setMain(e.target.value);
                setError(null);
              }}
              placeholder={
                mode === 'team' ? 'company.com or company name' : 'Full name or linkedin.com/in/…'
              }
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              className="w-full border-0 bg-transparent p-0 text-[clamp(20px,2.6vw,26px)] font-medium tracking-[-0.02em] text-ink outline-none placeholder:text-[#9AA39E] focus-visible:outline-none"
            />
          </div>
          {detected && (
            <span className="hidden flex-none items-center gap-1.5 rounded-full bg-mist px-2.5 py-1 text-xs font-medium text-slate sm:inline-flex">
              {detected.icon}
              {detected.label}
            </span>
          )}
          {main && (
            <button
              type="button"
              onClick={() => {
                setMain('');
                mainInput.current?.focus();
              }}
              aria-label="Clear"
              className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-full text-muted hover:bg-mist hover:text-ink"
            >
              <CloseIcon size={18} />
            </button>
          )}
        </div>

        {error && (
          <p id={errorId} role="alert" className="m-0 px-4 pb-3 text-sm font-medium text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-5 rounded-[14px] bg-[#F7F8F7] px-4 py-5">
          {mode === 'team' ? (
            <>
              <Option label="Team">
                <ChoiceGroup
                  label="Team"
                  value={team}
                  onChange={setTeam}
                  options={TEAMS.map((t) => ({ value: t, label: TEAM_LABELS[t] }))}
                />
              </Option>
              <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
                <Option label="Level">
                  <ChoiceGroup
                    label="Level"
                    value={seniority}
                    onChange={setSeniority}
                    options={LEVELS}
                  />
                </Option>
                <Option label="Location">
                  <div className="relative inline-flex">
                    <PinIcon
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
                    />
                    <select
                      aria-label="Location"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="min-h-10 cursor-pointer appearance-none rounded-full border border-line bg-white pr-9 pl-9 text-sm font-medium text-ink hover:border-ink"
                    >
                      {REGION_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.value || 'Anywhere'}
                        </option>
                      ))}
                    </select>
                    <ChevronIcon
                      size={16}
                      className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
                    />
                  </div>
                </Option>
              </div>
            </>
          ) : isProfileLink ? (
            <p className="m-0 flex items-center gap-2.5 text-[15px] text-slate">
              <span className="flex size-6 flex-none items-center justify-center rounded-full bg-moss text-white">
                <LinkIcon size={14} />
              </span>
              We&apos;ll read the profile to see where they work now.
            </p>
          ) : (
            <Option
              label="Company"
              hint={
                needsCompany
                  ? 'Needed for a name. Or paste their LinkedIn profile instead.'
                  : "Optional. We'll look up where they work. Add it for common names."
              }
            >
              <div className="relative">
                <BuildingIcon
                  size={18}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
                />
                <input
                  ref={companyInput}
                  aria-label={needsCompany ? 'Company' : 'Company (optional)'}
                  aria-required={needsCompany}
                  aria-invalid={needsCompany && !!error}
                  aria-describedby={needsCompany && error ? errorId : undefined}
                  value={company}
                  onChange={(e) => {
                    setCompany(e.target.value);
                    setError(null);
                  }}
                  placeholder="company.com or company name"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="min-h-11 w-full rounded-xl border border-line bg-white pr-3 pl-10 text-[15px] text-ink placeholder:text-[#9AA39E] hover:border-ink"
                />
              </div>
            </Option>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-3 pt-3 pb-1.5">
          <p className="order-2 m-0 w-full text-center text-sm text-muted sm:order-none sm:w-auto sm:text-left">
            Reads public pages only. Takes a minute or two.
          </p>
          <button
            type="submit"
            className="group inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink sm:w-auto px-5 text-[15px] font-semibold text-white transition-colors hover:bg-moss"
          >
            {mode === 'team' ? 'Find 10 people' : 'Find their email'}
            <ArrowRightIcon
              size={18}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </button>
        </div>
      </form>
    </div>
  );
}

function Option({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <span className="font-mono text-xs font-medium tracking-wide text-muted uppercase">
        {label}
      </span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  );
}
