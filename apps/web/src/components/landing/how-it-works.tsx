'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { workflowStage, type WorkflowHandle } from './engines/workflow-stage';

const STEPS = [
  ['You name a company', 'And the team you want to reach.', 'acme, engineering'],
  [
    'We read its public pages',
    'Team pages, blogs, talks, papers and press releases.',
    '31 pages read',
  ],
  [
    'We learn its email habit',
    'Published addresses show how the company writes them.',
    '7 of 8 addresses agree',
  ],
  ['We find the team', 'Names and roles from public pages and profiles.', '24 people found'],
  ['We check who is still there', 'Anyone who has moved on drops out.', '10 have moved on'],
  ['We rank the best ten', 'By role, seniority and how fresh the evidence is.', 'Best match first'],
  ['You get ten emails', 'Each with a confidence level and two backups.', 'Ready to copy'],
] as const;

export function HowItWorks() {
  const host = useRef<HTMLElement>(null);
  const stage = useRef<WorkflowHandle | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!host.current) return;
    stage.current = workflowStage(host.current, setStep);
    return () => stage.current?.stop();
  }, []);

  const current = STEPS[step]!;

  return (
    <section
      id="how"
      ref={host}
      className="on-dark relative scroll-mt-4 overflow-hidden bg-ink px-5 py-[clamp(64px,7vw,104px)] text-white sm:px-[clamp(20px,3vw,44px)]"
    >
      <canvas aria-hidden="true" className="absolute inset-0 size-full" />
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h2 className="relative m-0 max-w-[1000px] flex-[1_1_600px] text-[clamp(42px,6vw,92px)] leading-[0.95] font-bold tracking-[-0.055em] text-balance">
          One company name in.
          <br />
          Ten emails out.
        </h2>
        <button
          type="button"
          onClick={() => {
            stage.current?.play(!playing);
            setPlaying(!playing);
          }}
          className="relative min-h-12 min-w-[108px] cursor-pointer rounded-md border-2 border-white bg-ink px-5 text-base font-semibold text-white"
        >
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>
      <div className="mt-[clamp(20px,3vw,44px)] flex flex-row-reverse flex-wrap items-center gap-x-14 gap-y-6">
        <div
          data-stage="1"
          className="flex h-[clamp(360px,48vw,680px)] min-w-0 flex-[999_1_560px] items-end justify-center"
        >
          <p className="relative m-0 bg-ink px-3.5 py-2 text-center font-mono text-base font-medium text-sun">
            <span className="block font-sans text-[21px] leading-[1.3] font-semibold tracking-[-0.03em] text-white lg:hidden">
              {current[0]}
            </span>
            {current[2]}
          </p>
        </div>
        <ol className="relative m-0 min-w-0 flex-[1_1_340px] list-none p-0">
          {STEPS.map(([name, text], k) => {
            const on = k === step;
            return (
              <li key={name}>
                <button
                  type="button"
                  aria-current={on ? 'step' : undefined}
                  onClick={() => {
                    setStep(k);
                    stage.current?.go(k);
                  }}
                  className={cn(
                    'relative flex w-full cursor-pointer gap-[18px] border-0 bg-transparent pt-[13px] pb-[15px] text-left transition-colors duration-300',
                    on ? 'text-sun' : 'text-white',
                  )}
                >
                  <span className="flex-[0_0_22px] font-mono text-[15px] leading-7 font-medium">
                    {k + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[21px] leading-7 font-semibold tracking-[-0.03em]">
                      {name}
                    </span>
                    <span
                      className={cn(
                        'block text-[15px] leading-[1.4]',
                        on ? 'text-white' : 'text-ash',
                      )}
                    >
                      {text}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#2C3430]"
                  >
                    <span
                      className="block h-0.5 origin-left bg-sun"
                      style={{ transform: on ? 'scaleX(var(--p, 0))' : 'scaleX(0)' }}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
