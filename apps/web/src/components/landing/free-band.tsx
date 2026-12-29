'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { envelopeSwarm } from './engines/envelope-swarm';

export function FreeBand() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const swarm = envelopeSwarm(canvas.current, {
      text: 'FREE',
      step: 88,
      colors: [
        ['#FFE14A', '#0B0F0D'],
        ['#FFE14A', '#0B0F0D'],
        ['#FFFFFF', '#0B5D43'],
      ],
      strays: 0,
      place: (W, H) => ({ cx: W / 2, cy: H / 2, w: W * 0.93, h: H * 0.84 }),
    });
    return () => swarm.stop();
  }, []);

  return (
    <section className="on-dark bg-moss pt-10 pb-[clamp(64px,7vw,100px)] text-white">
      <canvas
        ref={canvas}
        role="img"
        aria-label="The word free, made of hundreds of envelopes"
        className="block h-[clamp(230px,40vw,560px)] w-full"
      />
      <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-7 px-5 pt-6 sm:px-[clamp(20px,3vw,44px)]">
        <div className="flex flex-[1_1_480px] flex-col gap-3">
          <h2 className="m-0 text-[clamp(34px,4.2vw,64px)] leading-none font-bold tracking-[-0.05em] text-balance">
            That&apos;s the whole pricing page.
          </h2>
          <p className="m-0 max-w-xl text-lg text-white/80">
            No account, no credits. Open source under MIT, so you can run your own copy too.
          </p>
        </div>
        <Link
          href="/search"
          className="lift rounded-md bg-sun px-[34px] py-[21px] text-xl font-semibold text-ink no-underline [--lift:#0B0F0D]"
        >
          Find people
        </Link>
      </div>
    </section>
  );
}
