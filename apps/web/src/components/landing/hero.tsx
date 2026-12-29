'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { LogoMark } from '@/components/ui/logo';
import { envelopeSwarm, type SwarmHandle } from './engines/envelope-swarm';

export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const swarm = useRef<SwarmHandle | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    swarm.current = envelopeSwarm(canvas.current, {
      text: '@',
      step: 44,
      colors: [
        ['#0B0F0D', '#FFE14A'],
        ['#0B0F0D', '#FFE14A'],
        ['#0B5D43', '#FFE14A'],
        ['#FFFFFF', '#0B0F0D'],
      ],
      strays: 26,
      place: (W, H) =>
        W < 900
          ? { cx: W * 0.5, cy: H - 180, w: Math.min(310, W * 0.8), h: 300, y0: H - 350 }
          : { cx: W * 0.8, cy: H * 0.52, w: Math.min(W * 0.46, H * 0.8), h: H * 0.8 },
    });
    return () => swarm.current?.stop();
  }, []);

  return (
    <section className="relative flex min-h-[min(900px,100svh)] flex-col bg-sun">
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      <header className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-[22px] sm:px-[clamp(20px,3vw,44px)]">
        <Link
          href="/"
          className="flex items-center gap-[11px] text-[22px] font-bold tracking-[-0.03em] text-ink no-underline"
        >
          <LogoMark dark className="h-[22px] w-[30px]" />
          Dakiya
        </Link>
        <nav aria-label="Landing" className="flex items-center gap-[22px]">
          <a
            href="#how"
            className="hidden py-3 font-semibold text-ink underline-offset-4 md:inline"
          >
            How it works
          </a>
          <a
            href="#run"
            className="hidden py-3 font-semibold text-ink underline-offset-4 md:inline"
          >
            See a run
          </a>
          <a
            href="https://github.com/amit429/dakiya"
            className="hidden py-3 font-semibold text-ink underline-offset-4 md:inline"
          >
            GitHub
          </a>
          <Link
            href="/search"
            className="rounded-md border-2 border-ink bg-sun px-[18px] py-3 font-semibold text-ink no-underline hover:bg-white"
          >
            Open the app
          </Link>
        </nav>
      </header>
      <div className="pointer-events-none relative flex flex-1 flex-col items-start justify-start gap-8 px-5 pt-8 pb-[370px] sm:px-[clamp(20px,3vw,44px)] md:justify-center md:pt-0 md:pb-[clamp(48px,5vw,72px)]">
        <h1 className="m-0 text-[clamp(62px,10.8vw,190px)] leading-[0.86] font-extrabold tracking-[-0.065em]">
          Reach
          <br />a person,
          <br />
          not info@.
        </h1>
        <p className="m-0 max-w-[460px] text-[21px] leading-[1.4] font-medium">
          Name a company and a team. Get the ten people worth writing to, with their most likely
          work emails.
        </p>
        <div className="pointer-events-auto flex flex-wrap gap-3">
          <Link
            href="/search"
            className="lift rounded-md bg-ink px-[30px] py-[19px] text-[19px] font-semibold text-white no-underline [--lift:#0B5D43]"
          >
            Find people, free
          </Link>
          <button
            type="button"
            onClick={() => swarm.current?.burst()}
            className="min-h-[60px] cursor-pointer rounded-md border-2 border-ink bg-sun px-6 text-[17px] font-semibold text-ink"
          >
            Scatter the post
          </button>
        </div>
      </div>
    </section>
  );
}

const BELT = [
  'first.last@',
  'flast@',
  'first@',
  'f.last@',
  'first_last@',
  'lastf@',
  'last.first@',
  'firstl@',
];

export function Ticker() {
  const items = [...BELT, ...BELT, ...BELT, ...BELT];
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-t-2 border-ink bg-white py-5 font-mono text-[26px] font-medium whitespace-nowrap text-ink"
    >
      <div className="belt inline-block">
        {items.map((b, i) => (
          <span key={i} className="inline-block pr-14">
            {b}
          </span>
        ))}
      </div>
    </div>
  );
}
