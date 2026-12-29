'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Choice<T extends string> {
  value: T;
  label: ReactNode;
}

/**
 * A row of mutually exclusive options built on native radio inputs, so arrow
 * keys, focus and screen readers all behave as expected.
 */
export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  variant = 'chips',
  className,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<Choice<T>>;
  onChange: (value: T) => void;
  variant?: 'chips' | 'segmented';
  className?: string;
}) {
  const name = useId();
  const segmented = variant === 'segmented';
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        segmented
          ? 'flex w-full rounded-xl bg-mist p-1 sm:inline-flex sm:w-auto'
          : 'flex flex-wrap gap-2',
        className,
      )}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <label
            key={o.value}
            className={cn(
              'relative inline-flex cursor-pointer items-center gap-2 font-medium whitespace-nowrap transition-colors select-none',
              'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-moss',
              segmented
                ? cn(
                    'min-h-10 flex-1 justify-center rounded-lg px-3 text-[15px] sm:flex-none sm:px-4',
                    on
                      ? 'bg-white text-ink shadow-[0_1px_2px_rgba(11,15,13,.12),0_0_0_1px_rgba(11,15,13,.06)]'
                      : 'text-muted hover:text-ink',
                  )
                : cn(
                    'min-h-10 rounded-full border px-4 text-sm',
                    on
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-white text-slate hover:border-ink hover:text-ink',
                  ),
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={on}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}
