'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { activeStepIndex, type StepCardState } from '@/features/research/run-state';
import { cn } from '@/lib/cn';
import { StepCard } from './step-card';

/** How far each wire between two steps is drawn, 0 to 1. */
export function wireFills(steps: StepCardState[]): number[] {
  return steps.map((_, i) => {
    if (i === 0) return 0;
    const prev = steps[i - 1]!;
    const cur = steps[i]!;
    if (cur.status !== 'queued') return 1;
    return prev.status === 'running' ? 0.5 : 0;
  });
}

export function PipelineTrack({ steps, fills }: { steps: StepCardState[]; fills?: number[] }) {
  const f = fills ?? wireFills(steps);
  return (
    <ol aria-label="Pipeline" className="mx-0.5 mb-[18px] flex list-none p-0">
      {steps.map((s, i) => {
        const queued = s.status === 'queued';
        const running = s.status === 'running';
        return (
          <li key={s.id} className={cn('flex items-center', i ? 'flex-1' : 'flex-none')}>
            {i > 0 && (
              <span aria-hidden="true" className="mx-0.5 h-0.5 flex-1 bg-rule sm:mx-1.5">
                <span
                  className="block h-0.5 origin-left bg-ink transition-transform duration-300"
                  style={{ transform: `scaleX(${f[i] ?? 0})` }}
                />
              </span>
            )}
            <span
              className={cn(
                'relative flex size-[30px] flex-none items-center justify-center rounded-md border-2 font-mono text-[13px] font-semibold',
                queued && 'border-rule bg-white text-stone',
                running && 'border-ink bg-sun text-ink',
                !queued && !running && 'border-ink bg-ink text-white',
                s.status === 'failed' && 'border-danger bg-danger',
              )}
            >
              {running && <span className="ring" />}
              {i + 1}
              <span
                className={cn(
                  'absolute top-[38px] left-1/2 hidden -translate-x-1/2 font-mono text-xs font-medium whitespace-nowrap sm:block',
                  queued ? 'text-stone' : 'text-ink',
                )}
              >
                {s.short}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The nine workflow cards. A grid on wide screens; a swipeable row on phones
 * that keeps the running step in view.
 */
export function RunBoard({
  steps,
  fills,
  lastAction,
}: {
  steps: StepCardState[];
  fills?: number[];
  lastAction?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const active = activeStepIndex(steps);

  useEffect(() => {
    const el = box.current;
    if (!el || active < 0 || el.scrollWidth <= el.clientWidth + 4) return;
    const card = el.children[active] as HTMLElement | undefined;
    if (card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 20, behavior: 'smooth' });
  }, [active]);

  return (
    <div>
      <PipelineTrack steps={steps} fills={fills} />
      <div
        ref={box}
        className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pt-2 pb-4 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(min(330px,100%),1fr))] sm:overflow-visible sm:px-0 sm:pb-0"
      >
        {steps.map((card, i) => (
          <div key={card.id} className="w-[86%] flex-none snap-center sm:w-auto">
            <StepCard
              card={card}
              index={i}
              action={i === steps.length - 1 && card.status === 'done' ? lastAction : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RunBar({
  id,
  subject,
  status,
  clock,
  tone,
  children,
}: {
  id: string;
  subject: string;
  status: string;
  clock: string;
  tone: 'idle' | 'running' | 'done' | 'failed';
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-[22px] gap-y-3 rounded-lg bg-ink py-3 pr-3 pl-5 font-mono text-[15px] text-white">
      <span className="flex items-center gap-2.5">
        <span
          className={cn(
            'size-2.5 rounded-full',
            tone === 'running' && 'blink bg-sun',
            tone === 'done' && 'bg-mint',
            tone === 'failed' && 'bg-[#E0614F]',
            tone === 'idle' && 'bg-[#6B7670]',
          )}
        />
        {id}
      </span>
      <span className="min-w-0 truncate text-ash">{subject}</span>
      <span className="flex-auto" />
      <span aria-live="polite">{status}</span>
      <span className="min-w-[70px] font-medium text-sun">{clock}</span>
      {children}
    </div>
  );
}

export function formatClock(ms: number) {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}
