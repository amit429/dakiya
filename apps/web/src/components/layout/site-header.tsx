'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/ui/logo';
import { cn } from '@/lib/cn';

const NAV = [
  { href: '/search', label: 'Search', match: ['/search', '/research'] },
  { href: '/history', label: 'History', match: ['/history'] },
  { href: '/settings', label: 'Settings', match: ['/settings'] },
];

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-8 border-b border-ink px-5 sm:px-7">
      <Logo className="py-3.5 text-ink" />
      <nav aria-label="Main" className="-mb-px flex gap-x-7">
        {NAV.map((item) => {
          const on = item.match.some((m) => path.startsWith(m));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'border-b-[3px] px-0.5 pt-[18px] pb-[15px] no-underline',
                on
                  ? 'border-ink font-semibold text-ink'
                  : 'border-transparent font-medium text-muted hover:text-ink',
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
