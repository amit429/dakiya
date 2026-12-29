'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { SENIORITIES, TEAMS, type Seniority, type Team } from '@dakiya/engine/types';
import { Button } from '@/components/ui/button';
import { historyStore } from '@/features/history/history-store';
import { downloadFile } from '@/lib/export';
import { GOAL_OPTIONS, REGION_OPTIONS, SENIORITY_LABELS } from '@/lib/format';
import { useHydrated } from '@/lib/local-store';
import { cn } from '@/lib/cn';
import {
  DEFAULT_SETTINGS,
  RETENTION_DAYS,
  settingsStore,
  useSettings,
  type Settings,
} from './settings-store';

const TOGGLES: Array<{ key: keyof Settings; name: string }> = [
  { key: 'showGuesses', name: 'Show people we could only guess' },
  { key: 'showBackups', name: 'Show backup emails' },
  { key: 'copyWithNames', name: 'Copy names along with emails' },
  { key: 'saveHistory', name: 'Keep my searches in this browser' },
];

const field =
  'mt-1.5 block min-h-12 w-full rounded-md border border-ink bg-white px-3 text-[15px] text-ink';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function SettingsForm() {
  const hydrated = useHydrated();
  const settings = useSettings();
  const [draft, setDraft] = useState('');
  const [skipError, setSkipError] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  if (!hydrated) return null;

  const update = (patch: Partial<Settings>) => settingsStore.set((s) => ({ ...s, ...patch }));

  const addSkip = (e: FormEvent) => {
    e.preventDefault();
    const domain = draft
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]!;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) {
      setSkipError('Use a website, like company.com.');
      return;
    }
    if (!settings.skipDomains.includes(domain))
      update({ skipDomains: [...settings.skipDomains, domain] });
    setDraft('');
    setSkipError(null);
  };

  const goalNote = GOAL_OPTIONS.find((g) => g.id === settings.goal)?.note;

  return (
    <div className="flex max-w-[880px] flex-col gap-0">
      <div className="mb-10 flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(32px,4.4vw,56px)] leading-[1.02] font-bold tracking-[-0.05em]">
          Your settings
        </h1>
        <p className="m-0 text-lg text-slate">
          No account needed. Settings are saved in this browser and apply the moment you change
          them.
        </p>
      </div>

      <Row title="Why you're writing" note="This changes who we rank first.">
        <div role="group" aria-label="Why you're writing" className="flex flex-wrap gap-2.5">
          {GOAL_OPTIONS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={settings.goal === g.id}
              onClick={() => update({ goal: g.id })}
              className={cn(
                'min-h-12 cursor-pointer rounded-md border border-ink px-4 font-medium',
                settings.goal === g.id ? 'bg-sun' : 'bg-white hover:bg-sun-soft',
              )}
            >
              {g.name}
            </button>
          ))}
        </div>
        <p className="m-0 mt-3 text-slate">{goalNote}</p>
      </Row>

      <Row title="Usual search" note="Every new search starts with these.">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="font-medium">
            Team
            <select
              value={settings.team}
              onChange={(e) => update({ team: e.target.value as Team })}
              className={field}
            >
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {cap(t)}
                </option>
              ))}
            </select>
          </label>
          <label className="font-medium">
            Seniority
            <select
              value={settings.seniority}
              onChange={(e) => update({ seniority: e.target.value as Seniority })}
              className={field}
            >
              {SENIORITIES.map((s) => (
                <option key={s} value={s}>
                  {cap(SENIORITY_LABELS[s])}
                </option>
              ))}
            </select>
          </label>
          <label className="font-medium">
            Location
            <select
              value={settings.region}
              onChange={(e) => update({ region: e.target.value })}
              className={field}
            >
              {REGION_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.value || 'Anywhere'}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Row>

      <Row title="Results">
        <div className="flex flex-col">
          {TOGGLES.map((t) => {
            const on = settings[t.key] as boolean;
            return (
              <label
                key={t.key}
                className="flex min-h-14 cursor-pointer items-center justify-between gap-4 border-b border-line font-medium last:border-0"
              >
                {t.name}
                <span className="relative flex-none">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={on}
                    onChange={() => update({ [t.key]: !on })}
                    className="peer absolute inset-0 cursor-pointer opacity-0"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-7 w-[50px] rounded-full transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-moss',
                      on ? 'bg-moss' : 'bg-[#7D8882]',
                    )}
                  >
                    <span
                      className="absolute top-1 size-5 rounded-full bg-white transition-[left]"
                      style={{ left: on ? 26 : 4 }}
                    />
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </Row>

      <Row title="Companies to skip" note="Your employer, perhaps. Only you see this list.">
        {settings.skipDomains.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {settings.skipDomains.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => update({ skipDomains: settings.skipDomains.filter((x) => x !== d) })}
                aria-label={`Stop skipping ${d}`}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md bg-ink px-3 font-mono text-sm text-white hover:bg-moss"
              >
                {d}
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
        <form onSubmit={addSkip} className="flex flex-wrap items-end gap-3">
          <label className="flex-[1_1_240px] font-medium">
            Company website
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="company.com"
              className={field}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <Button type="submit" className="min-h-12">
            Skip it
          </Button>
        </form>
        {skipError && (
          <p role="alert" className="m-0 mt-2 text-danger">
            {skipError}
          </p>
        )}
      </Row>

      <Row title="Your data" note="Everything stays on this device until you remove it.">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-[0_1_240px] font-medium">
            Delete my searches after
            <select
              value={settings.retentionDays}
              onChange={(e) => update({ retentionDays: Number(e.target.value) })}
              className={field}
            >
              {RETENTION_DAYS.map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? 'Never' : d === 1 ? '1 day' : `${d} days`}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            className="min-h-12"
            onClick={() =>
              downloadFile(
                'dakiya-data.json',
                JSON.stringify({ settings, searches: historyStore.get() }, null, 2),
                'application/json',
              )
            }
          >
            Download my data
          </Button>
          <Button
            variant="outline"
            className="min-h-12 hover:border-danger hover:text-danger"
            onClick={() => {
              if (!window.confirm('Delete all saved searches and settings from this browser?'))
                return;
              historyStore.reset();
              settingsStore.set(DEFAULT_SETTINGS);
              setCleared(true);
            }}
          >
            Delete everything
          </Button>
        </div>
        {cleared && (
          <p role="status" className="m-0 mt-3 text-moss">
            Done. This browser holds nothing from Dakiya now.
          </p>
        )}
      </Row>
    </div>
  );
}

function Row({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-ink py-8 md:grid-cols-[240px_1fr] md:gap-10">
      <div>
        <h2 className="m-0 text-lg font-bold tracking-[-0.02em]">{title}</h2>
        {note && <p className="m-0 mt-1 text-sm text-muted">{note}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}
