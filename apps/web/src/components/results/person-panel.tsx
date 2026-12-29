'use client';

import { useState } from 'react';
import type { RankedPerson } from '@dakiya/engine/types';
import { Button, buttonClass } from '@/components/ui/button';
import { SignalBars } from '@/components/ui/signal-bars';
import { copyText } from '@/lib/export';

export function PersonPanel({
  person,
  showBackups,
}: {
  person: RankedPerson;
  showBackups: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [bounced, setBounced] = useState(false);
  const { primary, alternates, confidence, label } = person.email;
  const address = bounced ? (alternates[0] ?? primary) : primary;
  const backups = bounced ? alternates.slice(1) : alternates;

  const copy = async () => {
    if (address && (await copyText(address))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <aside
      aria-label={`Details for ${person.name}`}
      className="flex flex-col gap-6 rounded-lg border border-ink bg-white p-6 lg:sticky lg:top-6"
    >
      <div>
        <h2 className="m-0 text-2xl font-bold tracking-[-0.03em]">{person.name}</h2>
        <div className="text-muted">
          {[person.title, person.location].filter(Boolean).join(' · ') || 'Role not listed'}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="font-mono text-[17px] break-all">
          {address ? <mark className="bg-sun px-1">{address}</mark> : 'No address could be built.'}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button onClick={copy} disabled={!address}>
            {copied ? 'Copied' : 'Copy email'}
          </Button>
          {person.linkedinUrl && (
            <a
              href={person.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass('outline')}
            >
              Open profile
            </a>
          )}
        </div>
      </div>

      <section>
        <h3 className="m-0 mb-1 flex items-center gap-2 text-[15px] font-semibold">
          <SignalBars level={confidence} labelled={false} />
          Why this email: {label}
        </h3>
        <p className="m-0 text-slate">{person.why.email}</p>
      </section>

      <section>
        <h3 className="m-0 mb-1 text-[15px] font-semibold">Why this person</h3>
        <p className="m-0 text-slate">{person.why.person}</p>
      </section>

      {showBackups && backups.length > 0 && (
        <section>
          <h3 className="m-0 mb-1 text-[15px] font-semibold">If it bounces, try</h3>
          <div className="font-mono text-sm leading-7">
            {backups.map((a) => (
              <div key={a} className="break-all">
                {a}
              </div>
            ))}
          </div>
        </section>
      )}

      {person.sourceUrls.length > 0 && (
        <section>
          <h3 className="m-0 mb-1 text-[15px] font-semibold">Seen on</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {person.sourceUrls.slice(0, 4).map((u) => (
              <li key={u} className="truncate">
                <a
                  href={u}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink hover:text-moss"
                >
                  {u.replace(/^https?:\/\/(www\.)?/, '')}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {alternates.length > 0 && (
        <Button variant="outline" onClick={() => setBounced((b) => !b)} aria-pressed={bounced}>
          {bounced ? 'Undo: it did not bounce' : 'It bounced'}
        </Button>
      )}
    </aside>
  );
}
