import Link from 'next/link';
import { cn } from '@/lib/cn';

export function LogoMark({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 30 22" className={cn('h-[19px] w-[26px]', className)}>
      <rect width="30" height="22" rx="2" fill={dark ? '#0B0F0D' : '#FFE14A'} />
      <path
        d="M3 4l12 9 12-9"
        fill="none"
        stroke={dark ? '#FFE14A' : '#0B0F0D'}
        strokeWidth="2.6"
      />
    </svg>
  );
}

export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        'flex items-center gap-2.5 text-[19px] font-bold tracking-[-0.03em] no-underline',
        className,
      )}
    >
      <LogoMark dark={dark} />
      Dakiya
    </Link>
  );
}
