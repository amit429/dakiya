'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { STEPS } from '@dakiya/engine/types';
import { formatClock, RunBar, RunBoard } from '@/components/run/run-board';
import { Button } from '@/components/ui/button';
import { ConfidenceLegend } from '@/components/ui/signal-bars';
import type { StepCardState } from '@/features/research/run-state';
import { copyText } from '@/lib/export';
import { SAMPLE_RUN, SAMPLE_TOTAL } from './sample-run-data';

/** Cards as they look t seconds into the scripted run. */
function cardsAt(t: number, playing: boolean): { steps: StepCardState[]; fills: number[] } {
  let start = 0;
  const fills: number[] = [];
  const steps = SAMPLE_RUN.map((s, i): StepCardState => {
    const p = (t - start) / s.seconds;
    fills.push(
      i
        ? Math.max(
            0,
            Math.min(1, (t - (start - SAMPLE_RUN[i - 1]!.seconds)) / SAMPLE_RUN[i - 1]!.seconds),
          )
        : 0,
    );
    start += s.seconds;
    const status = p <= 0 && !(i === 0 && playing) ? 'queued' : p < 1 ? 'running' : 'done';
    const n =
      status === 'done'
        ? s.lines.length
        : status === 'running'
          ? Math.min(s.lines.length, Math.ceil(Math.max(0.01, p) * s.lines.length * 1.15))
          : 0;
    return {
      id: STEPS[i]!.id,
      name: STEPS[i]!.name,
      short: STEPS[i]!.short,
      status,
      lines: s.lines.slice(0, n),
      summary: s.summary,
      ms: s.seconds * 1000,
    };
  });
  return { steps, fills };
}

export function SampleRun() {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const section = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    setCopied(false);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setT(SAMPLE_TOTAL);
      setPlaying(false);
      return;
    }
    const t0 = performance.now();
    setT(0);
    setPlaying(true);
    timer.current = setInterval(() => {
      const now = (performance.now() - t0) / 1000;
      if (now >= SAMPLE_TOTAL) {
        if (timer.current) clearInterval(timer.current);
        setT(SAMPLE_TOTAL);
        setPlaying(false);
      } else setT(now);
    }, 70);
  }, []);

  // Play once, the first time the section scrolls into view.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (timer.current) clearInterval(timer.current);
    };
  }, [start]);

  const { steps, fills } = cardsAt(t, playing);
  const ended = !playing && t >= SAMPLE_TOTAL;
  const active = steps.findIndex((s) => s.status === 'running');
  const emails = SAMPLE_RUN.at(-1)!.lines.map((l) => l.value);

  return (
    <section
      id="run"
      ref={section}
      className="dot-grid flex scroll-mt-4 flex-col gap-7 bg-white px-5 py-[clamp(72px,8vw,120px)] sm:px-[clamp(20px,3vw,44px)]"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h2 className="m-0 max-w-[1000px] flex-[1_1_600px] text-[clamp(42px,6vw,92px)] leading-[0.95] font-bold tracking-[-0.055em] text-balance">
          Watch one search run.
        </h2>
        <p className="m-0 flex-[0_1_400px] text-[19px] text-slate">
          A sample run on a made-up company. Every name and address here is fake.
        </p>
      </div>
      <RunBar
        id="run_0427"
        subject="acme.example / engineering"
        status={ended ? 'done, 10 emails' : active >= 0 ? `step ${active + 1} of 9` : 'ready'}
        clock={formatClock(Math.min(t, SAMPLE_TOTAL) * 1000)}
        tone={ended ? 'done' : playing ? 'running' : 'idle'}
      >
        <Button variant="sun" onClick={start}>
          {playing ? 'Restart' : ended ? 'Run again' : 'Run'}
        </Button>
      </RunBar>
      <RunBoard
        steps={steps}
        fills={fills}
        lastAction={
          <Button
            className="min-h-11 text-sm"
            onClick={async () => setCopied(await copyText(emails.join('\n')))}
          >
            {copied ? 'Copied' : 'Copy emails'}
          </Button>
        }
      />
      <div className="pt-1.5">
        <ConfidenceLegend />
      </div>
    </section>
  );
}
