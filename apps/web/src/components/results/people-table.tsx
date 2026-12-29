'use client';

import type { RankedPerson } from '@dakiya/engine/types';
import { SignalBars } from '@/components/ui/signal-bars';
import { cn } from '@/lib/cn';

export function PeopleTable({
  people,
  picked,
  selected,
  onPick,
  onSelect,
}: {
  people: RankedPerson[];
  picked: Set<string>;
  selected: string | null;
  onPick: (key: string, on: boolean) => void;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-ink">
      <table className="w-full min-w-[560px] border-collapse text-left">
        <thead>
          <tr className="border-b border-ink bg-mist font-mono text-[13px] text-slate">
            <th scope="col" className="w-14 px-4 py-3 font-medium">
              Pick
            </th>
            <th scope="col" className="px-2 py-3 font-medium">
              Person
            </th>
            <th scope="col" className="px-2 py-3 font-medium">
              Work email
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Confidence
            </th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => {
            const key = personKey(p);
            const on = selected === key;
            return (
              <tr
                key={key}
                className={cn(
                  'border-b border-line last:border-0',
                  on ? 'bg-sun-soft' : 'hover:bg-sun-soft/60',
                )}
              >
                <td className="px-4 py-2">
                  <input
                    type="checkbox"
                    checked={picked.has(key)}
                    onChange={(e) => onPick(key, e.target.checked)}
                    aria-label={`Pick ${p.name}`}
                    className="size-5 accent-ink"
                  />
                </td>
                <th scope="row" className="px-2 py-2 font-normal">
                  <button
                    type="button"
                    onClick={() => onSelect(key)}
                    aria-pressed={on}
                    className="flex min-h-11 w-full cursor-pointer flex-col items-start justify-center text-left"
                  >
                    <span className="font-semibold">{p.name}</span>
                    <span className="text-sm text-muted">{p.title ?? 'Role not listed'}</span>
                  </button>
                </th>
                <td className="px-2 py-2 font-mono text-sm break-all">
                  {p.email.primary ?? <span className="text-stone">no address</span>}
                </td>
                <td className="px-4 py-2">
                  <span className="flex items-center gap-2 text-sm whitespace-nowrap">
                    <SignalBars level={p.email.confidence} labelled={false} />
                    {p.email.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export const personKey = (p: RankedPerson) => `${p.rank}:${p.name}`;
