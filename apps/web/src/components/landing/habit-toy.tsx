'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

const K = '#0B0F0D';
const Y = '#FFE14A';
const G = '#0B5D43';
// [background, text, border] for: first part, last part, separator, @, domain.
const TILE: Array<[string, string, string]> = [
  [K, '#FFFFFF', K],
  [G, '#FFFFFF', G],
  ['#FFFFFF', K, K],
  [Y, K, K],
  ['#FFFFFF', K, '#FFFFFF'],
];

type Seg = Array<[string, number]>;
const FORMATS: Array<[string, (f: string, l: string) => Seg]> = [
  [
    'first.last',
    (f, l) => [
      [f, 0],
      ['.', 2],
      [l, 1],
    ],
  ],
  [
    'flast',
    (f, l) => [
      [f[0]!, 0],
      [l, 1],
    ],
  ],
  ['first', (f) => [[f, 0]]],
  [
    'f.last',
    (f, l) => [
      [f[0]!, 0],
      ['.', 2],
      [l, 1],
    ],
  ],
  [
    'first_last',
    (f, l) => [
      [f, 0],
      ['_', 2],
      [l, 1],
    ],
  ],
];

function toDomain(co: string) {
  let d =
    co
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]!
      .replace(/[^a-z0-9.-]/g, '') || 'company.com';
  if (!d.includes('.')) d += '.com';
  return d;
}

/** Type a name and a company, flip through formats. A toy: real searches learn the format. */
export function HabitToy() {
  const [name, setName] = useState('Ava Example');
  const [co, setCo] = useState('acme.example');
  const [format, setFormat] = useState(0);
  const [tick, setTick] = useState(0);
  const touched = useRef(false);

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const t = setInterval(() => {
      if (touched.current || rm.matches) return;
      setFormat((f) => (f + 1) % FORMATS.length);
      setTick((n) => n + 1);
    }, 2600);
    return () => clearInterval(t);
  }, []);

  const touch = () => {
    touched.current = true;
    setTick((n) => n + 1);
  };

  const parts = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z]/g, ''))
    .filter(Boolean);
  const f = parts[0] || 'name';
  const l = parts.length > 1 ? parts.at(-1)! : '';
  const seg: Seg = l ? FORMATS[format]![1](f, l) : [[f, 0]];
  const chars: Array<[string, number]> = [];
  for (const [w, k] of [
    ...seg,
    ['@', 3] as [string, number],
    [toDomain(co), 4] as [string, number],
  ]) {
    for (const c of w) chars.push([c, k]);
  }
  const address = chars.map((c) => c[0]).join('');

  return (
    <section className="flex flex-col gap-12 bg-sun px-5 py-[clamp(72px,8vw,120px)] sm:px-[clamp(20px,3vw,44px)]">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h2 className="m-0 flex-[1_1_600px] text-[clamp(42px,6vw,92px)] leading-[0.95] font-bold tracking-[-0.055em] text-balance">
          Every company has a habit.
        </h2>
        <p className="m-0 flex-[0_1_400px] text-[19px] text-slate">
          Learn how a company writes one address and you can write nearly all of them. Try your own
          name.
        </p>
      </div>
      <div className="[container-type:inline-size] [perspective:900px]">
        <div
          aria-hidden="true"
          className="flex justify-center gap-[0.05em] font-mono leading-none font-semibold"
          style={{ fontSize: `min(118px, ${(128 / chars.length).toFixed(2)}cqw)` }}
        >
          {chars.map(([c, k], i) => (
            <span
              key={`${tick}-${i}`}
              className={cn(
                'flex h-[1.16em] w-[0.72em] flex-none items-center justify-center rounded-[0.07em]',
                tick > 0 && 'flip-tile',
              )}
              style={{
                background: TILE[k]![0],
                color: TILE[k]![1],
                boxShadow: `inset 0 0 0 1px ${TILE[k]![2]}`,
                animationDelay: `${i * 22}ms`,
              }}
            >
              {c}
            </span>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          Example address: {address}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-5">
        <label className="flex flex-[1_1_220px] flex-col gap-2 text-[15px] font-semibold">
          Name
          <input
            value={name}
            maxLength={24}
            onChange={(e) => {
              setName(e.target.value);
              touch();
            }}
            className="h-[58px] w-full border-0 border-b-2 border-ink bg-transparent p-0 text-[26px] font-medium text-ink"
          />
        </label>
        <label className="flex flex-[1_1_220px] flex-col gap-2 text-[15px] font-semibold">
          Company website
          <input
            value={co}
            maxLength={24}
            onChange={(e) => {
              setCo(e.target.value);
              touch();
            }}
            className="h-[58px] w-full border-0 border-b-2 border-ink bg-transparent p-0 text-[26px] font-medium text-ink"
          />
        </label>
        <div
          role="group"
          aria-label="Email format"
          className="flex flex-[0_1_auto] flex-wrap gap-2"
        >
          {FORMATS.map(([label], i) => (
            <button
              key={label}
              type="button"
              aria-pressed={i === format}
              onClick={() => {
                setFormat(i);
                touch();
              }}
              className={cn(
                'min-h-12 cursor-pointer rounded-md border-2 border-ink px-4 font-mono text-[15px] font-medium',
                i === format ? 'bg-ink text-white' : 'bg-white text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="m-0 text-[15px] text-slate">
        This is only a toy. A real search finds the company&apos;s habit from published addresses.
      </p>
    </section>
  );
}
