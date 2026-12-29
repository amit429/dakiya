import { CONFIDENCE_LABELS, type Confidence } from '@dakiya/engine/types';

const OFF = 'rgba(11,15,13,.16)';

/** Four bars, like phone signal: more bars, more evidence behind the address. */
export function SignalBars({
  level,
  color = '#0B0F0D',
  labelled = true,
}: {
  level: Confidence;
  color?: string;
  labelled?: boolean;
}) {
  const fill = (n: number) => (level >= n ? color : OFF);
  return (
    <svg
      role={labelled ? 'img' : undefined}
      aria-label={labelled ? CONFIDENCE_LABELS[level] : undefined}
      aria-hidden={labelled ? undefined : true}
      width="22"
      height="15"
      viewBox="0 0 26 18"
      className="flex-none"
    >
      <rect x="0" y="12" width="5" height="6" fill={color} />
      <rect x="7" y="8" width="5" height="10" fill={fill(2)} />
      <rect x="14" y="4" width="5" height="14" fill={fill(3)} />
      <rect x="21" y="0" width="5" height="18" fill={fill(4)} />
    </svg>
  );
}

export const CONFIDENCE_HELP: Record<Confidence, string> = {
  4: 'found on a public page',
  3: 'clear habit, job confirmed',
  2: 'clear habit, older job evidence',
  1: 'job or habit not confirmed',
};

export function ConfidenceLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5 text-[15px]">
      <span className="font-semibold">Confidence</span>
      {([4, 3, 2, 1] as const).map((n) => (
        <span key={n} className="flex items-center gap-2">
          <SignalBars level={n} labelled={false} />
          <strong className="font-semibold">{CONFIDENCE_LABELS[n]}</strong>
          <span className="text-slate">{CONFIDENCE_HELP[n]}</span>
        </span>
      ))}
    </div>
  );
}
