import type { ReactNode } from 'react';
import type { StepLine } from '@dakiya/engine/types';
import { SignalBars } from '@/components/ui/signal-bars';
import type { StepCardState } from '@/features/research/run-state';
import { cn } from '@/lib/cn';

const CHIP: Record<StepCardState['status'], string> = {
  queued: 'bg-mist text-muted',
  running: 'bg-sun text-ink',
  done: 'bg-moss text-white',
  skipped: 'bg-mist text-slate',
  failed: 'bg-danger text-white',
};

function chipText(card: StepCardState) {
  if (card.status === 'done' && card.ms !== null) return `done ${(card.ms / 1000).toFixed(1)}s`;
  return card.status;
}

function footText(card: StepCardState) {
  if (card.status === 'running') return 'working';
  if (card.status === 'queued') return 'waiting';
  return card.summary ?? card.status;
}

function Line({ line }: { line: StepLine }) {
  const numeric = !!line.key && /^\d+$/.test(line.key);
  const tone = line.tone;
  return (
    <div className="line-in">
      <div className="flex min-h-[30px] items-center gap-2.5 font-mono text-sm">
        {line.initials && (
          <span
            aria-hidden="true"
            className={cn(
              'flex size-[26px] flex-none items-center justify-center rounded-full font-sans text-xs font-semibold text-ink',
              tone === 'strike' ? 'bg-mist' : 'bg-sun',
            )}
          >
            {line.initials}
          </span>
        )}
        {line.key !== undefined && (
          <span className={cn('flex-none text-stone', numeric ? 'min-w-6' : 'min-w-[78px]')}>
            {line.key}
          </span>
        )}
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            tone === 'dim' ? 'text-stone' : 'text-ink',
            tone === 'strike' && 'line-through',
          )}
          title={line.value}
        >
          <span className={cn(tone === 'mark' && 'bg-sun px-1 py-px')}>{line.value}</span>
        </span>
        {line.confidence && <SignalBars level={line.confidence} />}
        {line.tag && (
          <span
            className={cn(
              'flex-none rounded-[3px] font-medium',
              tone === 'ok' && 'text-moss',
              (tone === 'warn' || tone === 'strike') && 'text-amber',
              tone === 'hit' && 'bg-sun px-1.5 py-px text-ink',
              !['ok', 'warn', 'hit', 'strike'].includes(tone ?? '') && 'text-stone',
            )}
          >
            {line.tag}
          </span>
        )}
      </div>
      {line.bar !== undefined && (
        <div className="mb-2 h-1.5 bg-mist">
          <div
            className={cn('grow h-1.5', tone === 'dim' ? 'bg-ash' : 'bg-ink')}
            style={{ width: `${Math.max(0, Math.min(100, line.bar))}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function StepCard({
  card,
  index,
  action,
}: {
  card: StepCardState;
  index: number;
  action?: ReactNode;
}) {
  const queued = card.status === 'queued';
  const running = card.status === 'running';
  return (
    <article
      aria-label={`Step ${index + 1}: ${card.name}, ${card.status}`}
      className={cn(
        'relative flex min-h-[318px] flex-col overflow-hidden rounded-lg border-2 bg-white transition-[transform,box-shadow,border-color] duration-300',
        queued ? 'border-rule' : 'border-ink',
        running && '-translate-x-1 -translate-y-1 shadow-[8px_8px_0_#FFE14A]',
      )}
    >
      {running && <span aria-hidden="true" className="scan" />}
      <header
        className={cn(
          'flex items-center gap-3 border-b px-4 py-3.5',
          queued ? 'border-mist' : 'border-line',
        )}
      >
        <span className="font-mono text-[13px] font-medium text-stone">
          {String(index + 1).padStart(2, '0')}
        </span>
        <h3
          className={cn(
            'm-0 flex-1 text-[19px] font-bold tracking-[-0.03em]',
            queued ? 'text-stone' : 'text-ink',
          )}
        >
          {card.name}
        </h3>
        <span
          className={cn(
            'flex items-center gap-[7px] rounded px-[9px] py-1 font-mono text-xs font-medium whitespace-nowrap',
            CHIP[card.status],
          )}
        >
          <span className={cn('size-1.5 rounded-full bg-current', running && 'blink')} />
          {chipText(card)}
        </span>
      </header>
      <div className="flex flex-1 flex-col gap-0.5 px-4 py-3">
        {queued && (
          <div aria-hidden="true" className="flex flex-col gap-3.5 pt-2">
            {[72, 54, 81, 40].map((w) => (
              <span key={w} className="h-2.5 rounded-sm bg-mist" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
        {card.lines.map((line, i) => (
          <Line key={i} line={line} />
        ))}
        {running && (
          <span aria-hidden="true" className="blink font-mono text-sm font-medium">
            _
          </span>
        )}
      </div>
      <footer
        className={cn(
          'flex min-h-12 flex-wrap items-center justify-between gap-2 border-t px-4 py-2 font-mono text-sm font-medium',
          queued ? 'border-mist text-stone' : 'border-line',
          card.status === 'done' ? 'text-ink' : 'text-stone',
        )}
      >
        <span>{footText(card)}</span>
        {action}
      </footer>
    </article>
  );
}
